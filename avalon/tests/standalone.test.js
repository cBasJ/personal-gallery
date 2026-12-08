const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const { createServer } = require('../server/index');

const databaseUrl = process.env.AVALON_TEST_DATABASE_URL;
const origin = 'https://renyuz.cn';

async function start() {
  const server = createServer({ databaseUrl, allowedOrigins: [origin] });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;

  return {
    async call(path, data, token) {
      const response = await fetch(base + path, {
        method: data === undefined ? 'GET' : 'POST',
        headers: {
          Origin: origin,
          'Content-Type': 'application/json',
          ...(token && { Authorization: 'Bearer ' + token }),
        },
        body: JSON.stringify(data),
      });
      assert.equal(response.headers.get('access-control-allow-origin'), origin);
      const result = await response.json();
      assert.equal(response.status, 200, JSON.stringify(result));
      return result;
    },
    async checkPreflight() {
      const response = await fetch(base + '/api/join', {
        method: 'OPTIONS',
        headers: {
          Origin: origin,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'authorization,content-type',
        },
      });
      assert.equal(response.status, 204);
      assert.equal(response.headers.get('access-control-allow-origin'), origin);
      assert.match(response.headers.get('access-control-allow-headers'), /Authorization/i);
    },
    close: () => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  };
}

test('standalone server shares room state through Postgres and restores sessions on restart', { skip: !databaseUrl }, async () => {
  let first;
  let second;
  let reopened;
  try {
    [first, second] = await Promise.all([start(), start()]);
    const health = await Promise.all([first.call('/health'), second.call('/health')]);
    assert.ok(health.every(result => result.persistent && result.protocolVersion === 4));
    await second.checkPreflight();
    const clients = [first, second, first, second, second];
    const sessions = await Promise.all(clients.map(client => client.call('/api/session', {})));
    assert.equal(new Set(sessions.map(session => session.token)).size, 5);

    const { code } = await first.call('/api/create', { name: '房主' }, sessions[0].token);
    await Promise.all(clients.slice(1).map((client, i) =>
      client.call('/api/join', { name: '玩家' + (i + 1), code }, sessions[i + 1].token)
    ));
    const host = await first.call('/api/poll', { code }, sessions[0].token);
    assert.equal(host.players.length, 5);
    await Promise.all([first.close(), second.close()]);
    first = undefined;
    second = undefined;

    reopened = await start();
    const recovered = await Promise.all(sessions.map(({ token }) => reopened.call('/api/poll', { code }, token)));
    assert.ok(recovered.every(result => result.players.length === 5));
    assert.equal(new Set(recovered.map(result => result.seat)).size, 5);
    assert.ok(recovered[0].host);
    for (const { token } of sessions.slice().reverse()) {
      const state = await reopened.call('/api/poll', { code }, token);
      await reopened.call('/api/command', { code, command: 'leave', requestId: crypto.randomUUID(), revision: state.revision }, token);
    }
  } finally {
    await Promise.all([first?.close(), second?.close(), reopened?.close()]);
  }
});
