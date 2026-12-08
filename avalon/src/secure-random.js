function randomInteger(min, max) {
  const range = max - min;
  const limit = 2 ** 32 - (2 ** 32 % range);
  const buffer = new Uint32Array(1);
  do { crypto.getRandomValues(buffer); } while (buffer[0] >= limit);
  return min + buffer[0] % range;
}

module.exports = { randomInteger };
