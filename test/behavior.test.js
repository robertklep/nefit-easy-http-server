const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const serve = require('../lib/cli/server');

test('HTTP bridge preserves paths, query strings and JSON writes', async t => {
  const client = {
    get: async uri => ({ uri }),
    put: async (uri, body) => ({ uri, body }),
    status: async () => ({ temperature: 20 })
  };
  let server;
  const listen = http.Server.prototype.listen;
  t.mock.method(http.Server.prototype, 'listen', function (...args) {
    server = this;
    return listen.apply(this, args);
  });
  const closed = serve(client, { '--host': '127.0.0.1', '--port': 0 });
  await once(server, 'listening');
  t.after(() => { server.close(); return closed; });
  const base = 'http://127.0.0.1:' + server.address().port;
  const path = '/example/value?page=1';
  assert.deepEqual(await (await fetch(base + '/bridge' + path)).json(), { uri: path });
  const body = '{"value":20}';
  const response = await fetch(base + '/bridge' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  assert.deepEqual(await response.json(), { uri: path, body });
  assert.deepEqual(await (await fetch(base + '/api/status')).json(), { temperature: 20 });

  const malformed = await fetch(base + '/bridge' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{'
  });
  assert.equal(malformed.status, 400);
  assert.deepEqual(await malformed.json(), { error: 'Invalid JSON body' });
  client.get = async () => { throw new Error('MAX_RETRIES_REACHED'); };
  assert.equal((await fetch(base + '/bridge' + path)).status, 504);
});
