const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');

test('the join popup stays on the home screen, retains input on failure, and submits once', async () => {
 const ctx = new Proxy({
  measureText: text => ({ width: text.length * 14 }),
  createLinearGradient: () => ({ addColorStop() {} })
 }, { get: (target, key) => target[key] || (() => {}) });
 const options = [];
 let input, complete, keyboardHeight, rejectJoin;
 const requests = [];
 const wx = {
  createCanvas: () => ({ getContext: () => ctx }),
  getWindowInfo: () => ({ windowWidth: 320, windowHeight: 667, pixelRatio: 1, safeArea: { top: 44 } }),
  onTouchStart() {}, onTouchEnd() {}, onError() {}, request() {},
  showModal: () => assert.fail('joining should never open a modal'),
  onKeyboardInput: listener => { input = listener; },
  onKeyboardComplete: listener => { complete = listener; },
  onKeyboardHeightChange: listener => { keyboardHeight = listener; },
  showKeyboard: settings => options.push(settings),
  hideKeyboard: () => complete({})
 };
 class NetworkStub {
  async resume() { return false; }
  enter(action, payload) {
   requests.push({ action, payload: { ...payload } });
   return new Promise((resolve, reject) => { rejectJoin = reject; });
  }
 }
 const sandbox = vm.createContext({ wx, console, require: path => path==='./src/network'?{ Network: NetworkStub }:require('../'+path) });
 vm.runInContext(fs.readFileSync(require.resolve('../game'), 'utf8'), sandbox);
 const run = code => vm.runInContext(code, sandbox);
 const tap = (x, y) => run(`targets.find(t => ${x} >= t.x && ${x} < t.x+t.w && ${y} >= t.y && ${y} < t.y+t.h)?.fn()`);

 tap(150, 480);
 assert.equal(run('screen'), 'home');
 assert.equal(run('join.open'), true);
 tap(150, 450);
 assert.equal(requests.length, 0);
 tap(150, 275);
 assert.equal(options[0].maxLength, 4);
 input({ value: '0a123' });
 assert.equal(run('join.code'), '0123');
 keyboardHeight({ height: 290 });
 tap(150, 235);
 assert.equal(options[1].maxLength, 12);
 input({ value: ' 测试玩家 ' });
 const joining = tap(150, 450);
 tap(150, 450);
 assert.deepEqual(requests, [{ action: 'join', payload: { code: '0123', name: '测试玩家' } }]);
 rejectJoin(new Error('房间不存在'));
 await joining;
 assert.equal(run('join.error'), '房间不存在');
 assert.equal(run('join.code'), '0123');
 assert.equal(run('join.name'), ' 测试玩家 ');
 tap(150, 275);
 assert.equal(options[2].defaultValue, '0123');
 assert.equal(run('join.error'), '');
 tap(10, 220);
 assert.equal(run('join.open'), false);
 assert.equal(run('join.field'), null);
 assert.equal(run('screen'), 'home');
});
