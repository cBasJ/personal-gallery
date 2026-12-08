const { build } = require('esbuild');
const fs = require('node:fs/promises');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist', '.openai');

async function buildWorker() {
  await fs.mkdir(output, { recursive: true });
  await Promise.all([
    fs.copyFile(path.join(root, '.openai/hosting.json'), path.join(output, 'hosting.json')),
    fs.cp(path.join(root, 'drizzle'), path.join(output, 'drizzle'), { recursive: true }),
    build({
      absWorkingDir: root,
      entryPoints: ['worker/index.js'],
      outfile: path.join(root, 'dist/server/index.js'),
      platform: 'browser',
      target: 'es2022',
      bundle: true,
      format: 'esm',
    }),
  ]);
}

buildWorker().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
