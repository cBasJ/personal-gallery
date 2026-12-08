const assert = require('node:assert/strict');
const { test } = require('node:test');
const { getRoleImage, prefetchRoomArt } = require('../src/role-images');

test('room art waits for a home paint and a visible card reuses the pending prefetch', t => {
  const frames = [], idle = [], images = [];
  global.window = {
    requestAnimationFrame: callback => frames.push(callback),
    requestIdleCallback: callback => idle.push(callback),
  };
  global.wx = { createImage() {
    const image = { fetchPriority: 'auto' };
    images.push(image);
    return image;
  } };
  t.after(() => { delete global.window; delete global.wx; });

  prefetchRoomArt();
  prefetchRoomArt();
  assert.equal(frames.length, 1);
  frames.shift()();
  assert.equal(images.length, 0);
  frames.shift()();
  idle.shift()();
  assert.deepEqual(images.map(image => [image.src, image.fetchPriority]), [
    ['assets/cards/notice_board.webp', 'low'],
    ['assets/cards/cover_light_green.jpg', 'low'],
    ...require('../src/avatars').avatars.map(a => [a.path, 'low']),
  ]);

  let painted = 0;
  assert.equal(getRoleImage('weicover', () => painted++), null);
  assert.equal(images.length, 20);
  assert.equal(images[1].fetchPriority, 'auto');
  images[1].onload();
  assert.equal(painted, 1);
  assert.equal(getRoleImage('cover'), images[1]);
  assert.equal(getRoleImage('weicover'), images[1]);

  assert.equal(getRoleImage('notice_board', () => painted++), null);
  images[0].onerror();
  assert.equal(images[0].src, 'assets/cards/notice_board.png');
  images[0].onload();
  assert.equal(painted, 2);
  assert.equal(getRoleImage('notice_board'), images[0]);
});
