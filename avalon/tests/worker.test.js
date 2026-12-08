const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { test } = require('node:test');
const { build } = require('esbuild');

test('hosted sessions and room state survive requests and concurrent joins', async () => {
  const { outputFiles } = await build({
    entryPoints: ['worker/index.js'], write: false, bundle: true, format: 'esm',
  });
  const { default: worker } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('drizzle/0000_rooms.sql', 'utf8'));
  const db = {
    withSession() { return this; },
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      function use(params) {
        return {
          async first() { return statement.get(...params); },
          async run() { return { meta: { changes: statement.run(...params).changes } }; },
        };
      }
      return { ...use([]), bind: (...params) => use(params) };
    },
  };

  const origin = 'https://renyuz.cn';
  async function call(path, data, token) {
    const request = new Request('https://avalon.test' + path, {
      method: data ? 'POST' : 'GET',
      body: data ? JSON.stringify(data) : undefined,
      headers: { origin, ...(token && { authorization: 'Bearer ' + token }) },
    });
    const response = await worker.fetch(request, { DB: db });
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    const result = await response.json();
    assert.equal(response.status, 200, JSON.stringify(result));
    return result;
  }

  try {
    assert.equal((await call('/health')).persistent, true);
    const { status, headers } = await worker.fetch(new Request('https://avalon.test/api/session', {
      method: 'OPTIONS', headers: { origin },
    }), { DB: db });
    assert.equal(status, 204);
    assert.match(headers.get('access-control-allow-headers'), /Authorization/);

    const tokens = (await Promise.all(Array.from({ length: 5 }, () => call('/api/session', {})))).map(result => result.token);
    assert.equal(new Set(tokens).size, 5);
    const { code } = await call('/api/create', { name: '房主' }, tokens[0]);
    await Promise.all(tokens.slice(1).map((token, index) => call('/api/join', { code, name: '玩家' + (index + 1) }, token)));
    const states = await Promise.all(tokens.map(token => call('/api/poll', { code }, token)));
    assert.ok(states.every(state => state.players.length === 5));
    assert.equal(new Set(states.map(state => state.seat)).size, 5);

    const poll = token => call('/api/poll', { code }, token);
    const command = async (token, action, payload = {}) => {
      const state = await poll(token);
      return call('/api/command', { code, command: action, payload, requestId: crypto.randomUUID(), revision: state.revision }, token);
    };
    assert.equal(new Set(states.map(state => state.players[state.seat].avatar)).size, 5);
    const unused = Array.from({ length: 18 }, (_, i) => i).find(id => !states[0].players.some(p => p.avatar === id));
    await command(tokens[0], 'avatar', { avatar: unused });
    assert.ok((await Promise.all(tokens.map(poll))).every(state => state.players[0].avatar === unused));
    for (const token of tokens) await command(token, 'ready', { ready: true });
    await command(tokens[0], 'start');
    const players = await Promise.all(tokens.map(poll));
    assert.deepEqual(new Set(players.map(state => state.me.role)), new Set(['梅林', '派西维尔', '忠臣', '刺客', '莫甘娜']));
    assert.ok(players.every(state => state.phase === 'identity' && state.revealedRoles === null));
  } finally {
    sqlite.close();
  }
});
