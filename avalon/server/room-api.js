const { Rooms } = require('./rooms');
const { createGame } = require('../src/state');

const sessionLifetime = 12 * 60 * 60 * 1000;
const roomLifetime = 4 * 60 * 60 * 1000;
const initial = '{"sessions":[],"rooms":[]}';

function recover(snapshot) {
  const { sessions, rooms: data } = JSON.parse(snapshot);
  const rooms = new Rooms({ scheduleResults: false });
  for (const room of data) {
    room.game = Object.assign(createGame(), room.game);
    room.acks = new Set();
    room.requests = new Map(room.requests.map(key => [key, true]));
    rooms.rooms.set(room.code, room);
    for (const player of room.players) rooms.membership.set(player.id, room.code);
  }
  return { rooms, sessions: new Map(sessions) };
}

function serialize({ rooms, sessions }) {
  return JSON.stringify({
    sessions: [...sessions],
    rooms: [...rooms.rooms.values()].map(room => ({
      ...room, acks: [], requests: [...room.requests.keys()].slice(-160),
    })),
  });
}

function newSession({ rooms, sessions }, now) {
  for (const [token, session] of sessions) {
    if (session.expires <= now) sessions.delete(token);
  }
  for (const [code, room] of rooms.rooms) {
    if (!['lobby','ended'].includes(room.game.phase) || now - room.updated < roomLifetime) continue;
    rooms.rooms.delete(code);
    for (const player of room.players) rooms.membership.delete(player.id);
  }
  if (sessions.size >= 600) return [429, { error: '联机服务繁忙，请稍后再试' }];
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), value => value.toString(16).padStart(2, '0')).join('');
  sessions.set(token, { id: crypto.randomUUID(), expires: now + sessionLifetime });
  return [200, { token }];
}

function run(state, endpoint, token, data, now) {
  const { rooms, sessions } = state;
  if (endpoint === 'session') return newSession(state, now);
  const session = sessions.get(token);
  if (!session || session.expires <= now) return [401, { error: '登录已过期' }];
  const { id } = session;
  const code = String(data.code);
  try {
    if (endpoint === 'create') {
      if (rooms.rooms.size >= 48) return [429, { error: '房间已满，请稍后再试' }];
      return [200, rooms.create(id, data.settings, data.name)];
    }
    if (endpoint === 'join') return [200, rooms.join(id, code, data.name)];
    if (endpoint === 'poll') {
      const current = rooms.get(code);
      if(current.kicked?.includes(id)&&!current.players.some(p=>p.id===id))return [200,rooms.poll(id,code)];
      const player = rooms.player(current, id);
      const previous = player.lastSeen;
      const revision = current.revision;
      const result = rooms.poll(id, code);
      if (current.revision === revision && now - previous < 8000) player.lastSeen = previous;
      return [200, result];
    }
    return [200, rooms.command(id, code, data.command, data.payload, data.requestId, data.revision, data.actionStage)];
  } catch (error) {
    return [400, { error: error.message }];
  }
}

async function handleRoomRequest(store, endpoint, token, data) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const row = await store.read();
    const snapshot = row?.snapshot || initial;
    const state = recover(snapshot);
    const result = run(state, endpoint, token, data, Date.now());
    const next = serialize(state);
    if (next === snapshot || await store.write(row?.version, next)) return result;
  }
  return [503, { error: '房间正在同步，请稍后重试' }];
}

module.exports = { handleRoomRequest, recover, serialize };
