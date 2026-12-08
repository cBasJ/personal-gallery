import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createReadStream, statSync } from 'node:fs';
import { resolve, sep, extname } from 'node:path';
import { Readable } from 'node:stream';
import { WebSocketServer, WebSocket } from 'ws';
import gateway, { AvalonRoom } from './room.mjs';

const origin = process.env.PUBLIC_ORIGIN;
const secret = process.env.SESSION_SECRET;
if (!origin || !secret || secret.length < 32) throw Error('PUBLIC_ORIGIN and SESSION_SECRET required');
const db = new DatabaseSync(process.env.ROOM_DB || 'rooms.sqlite');
db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS room_data (room TEXT, key TEXT, value TEXT, PRIMARY KEY(room,key))');
const get = db.prepare('SELECT value FROM room_data WHERE room=? AND key=?');
const put = db.prepare('INSERT OR REPLACE INTO room_data VALUES (?,?,?)');
const del = db.prepare('DELETE FROM room_data WHERE room=? AND key=?');
const clear = db.prepare('DELETE FROM room_data WHERE room=?');
const entries = new Map();
const env = { SESSION_SECRET: secret, DEV_ORIGIN: origin };

function roomFor(code) {
  if (entries.has(code)) return entries.get(code);
  const sockets = new Set();
  let ready, timer, deadline = null;
  const storage = {
    async get(key) { const row = get.get(code,key); return row ? JSON.parse(row.value) : undefined; },
    async put(key,value) { put.run(code,key,JSON.stringify(value)); },
    async deleteAll() { clear.run(code); },
    async getAlarm() { return deadline; },
    async setAlarm(at) {
      deadline = at;
      put.run(code,'alarm',JSON.stringify(at));
      clearTimeout(timer);
      timer = setTimeout(async () => {
        deadline = null;
        try {
          await ready;
          await object.alarm();
          if (deadline === null) {
            del.run(code,'alarm');
            if (!sockets.size) entries.delete(code);
          }
        } catch (error) {
          console.error('Room alarm failed',error);
          await storage.setAlarm(Date.now()+1000);
        }
      },Math.max(0,at-Date.now()));
      timer.unref();
    }
  };
  const context = {
    storage,
    blockConcurrencyWhile(fn) { ready = fn(); },
    getWebSockets() { return [...sockets].filter(socket=>socket.readyState===WebSocket.OPEN); },
    acceptWebSocket(socket) { sockets.add(socket); socket.once('close',()=>sockets.delete(socket)); },
  };
  const object = new AvalonRoom(context,env);
  const entry = {object,context,ready};
  entries.set(code,entry);
  return entry;
}
env.ROOMS = {idFromName:code=>code,get:code=>({async fetch(req){
  const entry=roomFor(code);
  await entry.ready;
  return entry.object.fetch(req);
}})};
for(const row of db.prepare("SELECT room,value FROM room_data WHERE key='alarm'").all()){
  const entry=roomFor(row.room);
  await entry.ready;
  await entry.context.storage.setAlarm(Number(row.value));
}

const root=resolve('web');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,origin);
    if(url.pathname.startsWith('/api/')||url.pathname==='/health'){
      const chunks=[];
      let size=0;
      for await(const chunk of req){
        size+=chunk.length;
        if(size>16384){res.writeHead(413).end();return;}
        chunks.push(chunk);
      }
      const response=await gateway.fetch(new Request(url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)}),env);
      res.writeHead(response.status,Object.fromEntries(response.headers));
      if(response.body)Readable.fromWeb(response.body).pipe(res);else res.end();
      return;
    }
    const filename=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    if(!['GET','HEAD'].includes(req.method)||!filename.startsWith(root+sep)||!statSync(filename,{throwIfNoEntry:false})?.isFile()){
      res.writeHead(404).end();return;
    }
    res.writeHead(200,{'Content-Type':types[extname(filename)]||'application/octet-stream','Cache-Control':extname(filename)==='.html'?'no-cache':'public, max-age=3600','X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD')res.end();else createReadStream(filename).on('error',()=>res.destroy()).pipe(res);
  }catch(error){
    if(!res.headersSent)res.writeHead(400);
    res.end();
  }
});
const wss=new WebSocketServer({noServer:true,maxPayload:16384});
server.on('upgrade',(req,stream,head)=>{
  const match=/^\/ws\/(\d{4})$/.exec(req.url);
  if(!match||(req.headers.origin&&req.headers.origin!==origin)){stream.destroy();return;}
  const entry=roomFor(match[1]);
  if(entry.context.getWebSockets().length>=32){stream.destroy();return;}
  wss.handleUpgrade(req,stream,head,socket=>{
    let attachment={expires:Date.now()+10000};
    socket.serializeAttachment=value=>{attachment=value;};
    socket.deserializeAttachment=()=>attachment;
    socket.on('error',()=>socket.terminate());
    entry.context.acceptWebSocket(socket);
    const initialized=entry.ready.then(()=>entry.object.scheduleConnectionCheck());
    initialized.catch(()=>socket.close(1011));
    socket.on('message',(message,binary)=>{
      if(binary){socket.close(1003);return;}
      initialized.then(()=>entry.object.webSocketMessage(socket,message.toString())).catch(()=>socket.close(1011));
    });
  });
});
server.listen(Number(process.env.PORT||18887),'127.0.0.1');
