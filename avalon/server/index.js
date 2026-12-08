const http = require('node:http');
const crypto = require('node:crypto');
const { createReadStream } = require('node:fs');
const { stat } = require('node:fs/promises');
const path = require('node:path');
const { Rooms } = require('./rooms');
const { handleRoomRequest } = require('./room-api');
const { createPostgresStore } = require('./postgres-store');

const dist = path.resolve(__dirname, '../build/web');
const binaryTypes = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'], ['.txt', 'text/plain; charset=utf-8'],
  ['.jpg', 'image/jpeg'], ['.png', 'image/png'], ['.webp', 'image/webp'],
  ['.ttf', 'font/ttf'], ['.woff2', 'font/woff2'],
]);
const endpoints = new Set(['session', 'create', 'join', 'poll', 'command']);
const extraOrigins = (process.env.ALLOWED_ORIGINS || '').split(',').map(origin => origin.trim()).filter(Boolean);

function json(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

async function readData(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16384) {
      request.resume();
      throw Object.assign(new Error('请求过大'), { status: 413 });
    }
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString() || '{}');
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch {}
  throw new Error('JSON无效');
}

async function serveStatic(request, response, pathname) {
  if (pathname === '/test') pathname = '/';
  const target = path.resolve(dist, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname));
  const type = binaryTypes.get(path.extname(target));
  if (!target.startsWith(dist + path.sep) || !type) return json(response, 404, { error: '页面不存在' });

  const file = await stat(target).catch(error => {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
    throw error;
  });
  if (!file?.isFile()) return json(response, 404, { error: '页面不存在，请先运行 npm run build' });
  response.writeHead(200, { 'Content-Type': type, 'Content-Length': file.size, 'Cache-Control': 'no-cache' });
  if (request.method === 'HEAD') return response.end();
  const stream = createReadStream(target);
  stream.on('error', error => response.destroy(error));
  stream.pipe(response);
}

function createServer({ databaseUrl = process.env.DATABASE_URL, allowedOrigins = extraOrigins } = {}) {
  const store = databaseUrl ? createPostgresStore(databaseUrl) : null;
  const rooms = new Rooms();
  const sessions = new Map();
  const lifetime = 24 * 60 * 60 * 1000;

  const server = http.createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      const { pathname } = new URL(request.url, 'http://avalon.local');
      const origin = request.headers.origin;
      if (origin && allowedOrigins.includes(origin)) {
        response.setHeader('Access-Control-Allow-Origin', origin);
        response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
        response.setHeader('Vary', 'Origin');
      }
      if (pathname === '/health' && request.method === 'GET') {
        if (store) {
          try {
            await store.read();
          } catch (error) {
            console.error('健康检查无法读取数据库', error.code || error.name);
            return json(response, 503, { error: '联机服务暂不可用' });
          }
        }
        return json(response, 200, { ok: true, mode: store ? 'standalone' : 'local-development', persistent: !!store, protocolVersion: 4, resultDurationMs: 3000, autoVoteResult: true, autoMissionResult: true });
      }
      const endpoint = pathname.startsWith('/api/') ? pathname.slice(5) : '';
      if (!endpoint) {
        if (['GET', 'HEAD'].includes(request.method)) {
          return await serveStatic(request, response, pathname);
        }
        return json(response, 405, { error: '不支持的请求方式' });
      }
      if (!endpoints.has(endpoint)) return json(response, 404, { error: '接口不存在' });

      if (request.method === 'OPTIONS') return response.writeHead(204).end();
      if (request.method !== 'POST') return json(response, 405, { error: '仅支持POST' });

      const data = await readData(request);
      const token = (request.headers.authorization || '').replace(/^Bearer /, '');
      if (store) {
        try {
          const [status, payload] = await handleRoomRequest(store, endpoint, token, data);
          return json(response, status, payload);
        } catch (error) {
          console.error('联机数据库请求失败', error.code || error.name);
          return json(response, 503, { error: '联机服务暂不可用' });
        }
      }
      if (endpoint === 'session') {
        const token = crypto.randomBytes(32).toString('hex');
        const now = Date.now();
        for (const [key, value] of sessions) {
          if (value.expires <= now) sessions.delete(key);
        }
        sessions.set(token, { id: crypto.randomUUID(), expires: now + lifetime });
        return json(response, 200, { token });
      }

      const session = sessions.get(token);
      if (!session || session.expires <= Date.now()) return json(response, 401, { error: '登录已过期' });
      const { id } = session;
      const code = String(data.code);
      if (endpoint === 'create') return json(response, 200, rooms.create(id, data.settings, data.name));
      if (endpoint === 'join') return json(response, 200, rooms.join(id, code, data.name));
      if (endpoint === 'poll') return json(response, 200, rooms.poll(id, code));
      return json(response, 200, rooms.command(id, code, data.command, data.payload, data.requestId, data.revision, data.actionStage));
    } catch (error) {
      if (!response.destroyed && !response.headersSent) json(response, error.status || 400, { error: error.message });
    }
  });
  if (store) server.once('close', () => { void store.close(); });
  return server;
}

const server = createServer();
if (require.main === module) {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 8787);
  server.listen(port, host, () => console.log('阿瓦隆网页版 http://' + host + ':' + server.address().port + '/'));
}

module.exports = { createServer, server };
