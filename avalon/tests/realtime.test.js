const {test}=require('node:test');const assert=require('node:assert/strict');const {build}=require('esbuild');
test('isolated durable rooms restore state, reject forged sessions and personalize socket messages',async()=>{const {outputFiles}=await build({entryPoints:['worker/realtime.js'],bundle:true,write:false,format:'esm',platform:'browser'});const {default:gateway,AvalonRoom}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));const stores=new Map(),objects=new Map();const env={SESSION_SECRET:'test-only-secret'};function instance(code){if(!objects.has(code)){if(!stores.has(code))stores.set(code,new Map());const store=stores.get(code);const ctx={storage:{get:async k=>store.get(k),put:async(k,v)=>store.set(k,v),setAlarm:async()=>{},deleteAll:async()=>store.clear()},getWebSockets:()=>[],blockConcurrencyWhile(fn){this.ready=fn();}};const object=new AvalonRoom(ctx,env);objects.set(code,{object,ctx});}return objects.get(code);}env.ROOMS={idFromName:n=>n,get:code=>({fetch:async r=>{const {object,ctx}=instance(code);await ctx.ready;return object.fetch(r);}})};
 async function call(path,data,token){const response=await gateway.fetch(new Request('https://test'+path,{method:'POST',headers:token?{authorization:'Bearer '+token}:{},body:JSON.stringify(data)}),env);return {status:response.status,data:await response.json()};}const tokens=[];for(let i=0;i<5;i++)tokens.push((await call('/api/session',{})).data.token);assert.equal((await call('/api/create',{name:'bad'},'forged')).status,401);const first=(await call('/api/create',{name:'房主'},tokens[0])).data;for(let i=1;i<5;i++)assert.equal((await call('/api/join',{code:first.code,name:'玩家'+i},tokens[i])).status,200);const second=(await call('/api/create',{name:'独立房间'},tokens[0])).data;assert.notEqual(first.code,second.code);assert.equal(stores.size,2);
 const poll=async i=>(await call('/api/poll',{code:first.code},tokens[i])).data;async function cmd(i,command,payload={}){const state=await poll(i);const response=await call('/api/command',{code:first.code,command,payload,requestId:crypto.randomUUID(),revision:state.revision,actionStage:state.actionStage},tokens[i]);assert.equal(response.status,200,JSON.stringify(response));return response.data;}for(let i=0;i<5;i++)await cmd(i,'ready',{ready:true});await cmd(0,'start');objects.delete(first.code);assert.equal((await poll(0)).phase,'identity');
 const states=[];for(let i=0;i<5;i++){const messages=[];const ws={send:s=>messages.push(JSON.parse(s)),serializeAttachment(u){this.user=u},deserializeAttachment(){return this.user},close(){this.closed=true}};const {object}=instance(first.code);object.ctx.getWebSockets=()=>[ws];await object.webSocketMessage(ws,JSON.stringify({type:'auth',token:tokens[i]}));const state=messages.find(m=>m.type==='state').state;assert.equal(state.seat,i);assert.equal(state.revealedRoles,null);assert(state.players.every(p=>!p.role));states.push(state.me.role);}assert.equal(new Set(states).size,5);
 const {object,ctx}=instance(first.code);
 const room=object.rooms.get(first.code);
 const sent=[];
 const socket={
  user:{id:room.players[0].id,expires:Date.now()+60000},
  deserializeAttachment(){return this.user;},
  serializeAttachment(user){this.user=user;},
  send(message){sent.push(JSON.parse(message));},
 };
 ctx.storage.put=async()=>assert.fail('heartbeat must not write a snapshot');
 ctx.getWebSockets=()=>assert.fail('heartbeat must not broadcast room state');
 await object.webSocketMessage(socket,JSON.stringify({type:'ping'}));
 assert.deepEqual(sent,[{type:'pong'}]);
 assert.ok(socket.user.lastPing>0);

 const earlier=Date.now()+2000;
 room.resultUntil=earlier;
 ctx.storage.getAlarm=async()=>earlier;
 ctx.storage.setAlarm=async()=>assert.fail('connection must preserve the earlier alarm');
 await object.scheduleConnectionCheck();
 const scheduled=[];
 ctx.storage.getAlarm=async()=>null;
 ctx.storage.setAlarm=async at=>scheduled.push(at);
 await object.scheduleConnectionCheck();
 assert.deepEqual(scheduled,[earlier]);

});
