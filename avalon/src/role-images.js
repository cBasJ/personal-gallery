const { avatars } = require('./avatars');

const cards = {
  desktop: 'desktop', homepage: 'homepage', cover: 'cover_light_green', weicover: 'cover_light_green',
  '梅林': 'merlin', '派西维尔': 'percival', '忠臣': 'loyal', '刺客': 'assassin',
  '莫甘娜': 'morgana', '莫德雷德': 'mordred', '奥伯伦': 'oberon', '爪牙': 'minion',
};
const board = 'assets/cards/notice_board.webp';
const paths = new Map(Object.entries(cards).map(([role, file]) => [role, `assets/cards/${file}.jpg`]));
paths.set('notice_board', board);
paths.set('homepage-tablet','assets/cards/homepage-tablet.webp');
paths.set('desktop-tablet','assets/cards/desktop-tablet.webp');
for (const avatar of avatars) paths.set('avatar:' + avatar.id, avatar.path);

const cache = new Map();
let roomArtQueued = false;

function getRoleImage(role, refresh) {
  const path = paths.get(role);
  if (!path || typeof wx === 'undefined' || !wx.createImage) return null;

  const cached = cache.get(path);
  if (cached) {
    if (cached.ready) return cached.image;
    if (refresh) {
      cached.refresh = refresh;
      if (cached.image.fetchPriority === 'low') cached.image.fetchPriority = 'auto';
    }
    return null;
  }

  const image = wx.createImage();
  const entry = { image, ready: false, refresh };
  cache.set(path, entry);
  if (!refresh && 'fetchPriority' in image) image.fetchPriority = 'low';
  let fallback = path === board ? 'assets/cards/notice_board.png' : null;
  image.onload = () => {
    entry.ready = true;
    const notify = entry.refresh;
    entry.refresh = null;
    notify?.();
  };
  image.onerror = () => {
    if (!fallback) return cache.delete(path);
    const original = fallback;
    fallback = null;
    image.src = original;
  };
  image.src = path;
  return null;
}

function prefetchRoomArt() {
  if (roomArtQueued || typeof window === 'undefined') return;
  roomArtQueued = true;
  const prefetch = () => {
    getRoleImage('notice_board');
    getRoleImage('cover');
    for (const avatar of avatars) getRoleImage('avatar:' + avatar.id);
  };
  // Leave a paint between showing the home artwork and starting the background requests.
  window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
    if (window.requestIdleCallback) window.requestIdleCallback(prefetch, { timeout: 1000 });
    else prefetch();
  }));
}

module.exports = { getRoleImage, prefetchRoomArt };
