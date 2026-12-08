import { handleRoomRequest } from '../server/room-api.js';

const origins = new Set(['https://renyuz.cn', 'https://www.renyuz.cn']);
const endpoints = new Set(['session', 'create', 'join', 'poll', 'command']);
function roomStore(db) {
  const connection = db.withSession('first-primary');
  return {
    read: () => connection.prepare('SELECT version, snapshot FROM avalon_state WHERE id = 1').first(),
    async write(version, snapshot) {
      const write = version === undefined
        ? await connection.prepare('INSERT OR IGNORE INTO avalon_state (id, version, snapshot) VALUES (1, 0, ?)')
          .bind(snapshot).run()
        : await connection.prepare('UPDATE avalon_state SET snapshot = ?, version = ? WHERE id = 1 AND version = ?')
          .bind(snapshot, version + 1, version).run();
      return write.meta.changes === 1;
    },
  };
}

function respond(status, payload, headers) {
  return Response.json(payload, { status, headers });
}

async function parseBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return {};
  const decoder = new TextDecoder();
  let length = 0;
  let text = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 16384) {
        await reader.cancel();
        throw Object.assign(new Error('请求过大'), { status: 413 });
      }
      text += decoder.decode(value, { stream: true });
    }
    const data = JSON.parse(text + decoder.decode() || '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data;
  } catch (error) {
    if (error.status === 413) throw error;
    throw Object.assign(new Error('JSON无效'), { status: 400 });
  }
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if(path.startsWith('/realtime/')){
      if(!env.REALTIME)return Response.json({error:'实时服务未配置'},{status:503});
      const url=new URL(request.url);url.pathname=url.pathname.slice('/realtime'.length);
      return env.REALTIME.fetch(new Request(url,request));
    }
    const origin = request.headers.get('origin');
    const headers = new Headers({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Vary': 'Origin',
    });
    if (origin && !origins.has(origin)) return respond(403, { error: '请从阿瓦隆网页版进入' }, headers);
    if (origin) {
      headers.set('Access-Control-Allow-Origin', origin);
      headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      headers.set('Access-Control-Max-Age', '600');
    }

    try {
      if (request.method === 'GET' && path === '/health') {
        await env.DB.prepare('SELECT version FROM avalon_state WHERE id = 1').first();
        return respond(200, { ok: true, protocolVersion: 4, persistent: true }, headers);
      }
      const endpoint = path.startsWith('/api/') && path.slice(5);
      if (!endpoints.has(endpoint)) return respond(404, { error: '接口不存在' }, headers);
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
      if (request.method !== 'POST') return respond(405, { error: '仅支持POST' }, headers);
      const data = await parseBody(request);
      const token = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
      const [status, result] = await handleRoomRequest(roomStore(env.DB), endpoint, token, data);
      return respond(status, result, headers);
    } catch (error) {
      if (error.status) return respond(error.status, { error: error.message }, headers);
      console.error(error);
      return respond(503, { error: '联机服务暂不可用' }, headers);
    }
  },
};
