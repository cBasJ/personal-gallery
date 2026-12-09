import { createPublicKey, verify } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const issuer = 'https://token.actions.githubusercontent.com';
const workflows = new Map([
  ['/__deploy/resume', { site: 'resume', file: 'deploy.yml' }],
  ['/__deploy/avalon', { site: 'avalon', file: 'avalon.yml' }],
]);
const main = 'refs/heads/main';
let keySet;
let fetching;
let lastFetch = 0;

async function signingKey(kid) {
  if ((!keySet?.keys.has(kid) || keySet.expires <= Date.now()) &&
      Date.now() - lastFetch >= 10_000) {
    lastFetch = Date.now();
    fetching = (async () => {
      const response = await fetch(issuer + '/.well-known/jwks', {
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('GitHub signing keys unavailable');
      const { keys } = await response.json();
      keySet = {
        keys: new Map(keys.filter(key => key.kty === 'RSA').map(key =>
          [key.kid, createPublicKey({ key, format: 'jwk' })])),
        expires: Date.now() + 60 * 60 * 1000,
      };
    })().finally(() => { fetching = undefined; });
  }
  if (fetching) await fetching;
  if (keySet?.expires > Date.now()) return keySet.keys.get(kid);
}

async function authorized(token, route, workflow) {
  const parts = token?.match(/^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/);
  if (!parts || token.length > 8000) return false;
  const [, encodedHeader, encodedClaims, signature] = parts;
  let header;
  let claims;
  try {
    header = JSON.parse(Buffer.from(encodedHeader, 'base64url'));
    claims = JSON.parse(Buffer.from(encodedClaims, 'base64url'));
  } catch {
    return false;
  }
  const now = Math.floor(Date.now() / 1000);
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string' ||
      claims?.iss !== issuer || claims.aud !== 'https://renyuz.cn' + route ||
      claims.repository_id !== '1266273505' || claims.repository_owner_id !== '115469241' ||
      claims.ref !== main ||
      claims.workflow_ref !== 'cBasJ/personal-gallery/.github/workflows/' + workflow + '@' + main ||
      !['push', 'workflow_dispatch'].includes(claims.event_name) ||
      !Number.isSafeInteger(claims.exp) || claims.exp <= now ||
      !Number.isSafeInteger(claims.nbf) || claims.nbf > now + 30) {
    return false;
  }
  const key = await signingKey(header.kid);
  return !!key && verify('RSA-SHA256', Buffer.from(encodedHeader + '.' + encodedClaims),
    key, Buffer.from(signature, 'base64url'));
}

createServer({ requestTimeout: 10_000 }, async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  const route = request.url;
  const workflow = workflows.get(route);
  if (!workflow) return response.writeHead(404).end();
  if (request.method !== 'POST') return response.writeHead(405, { Allow: 'POST' }).end();
  const revision = request.headers['x-release-revision'];
  if (typeof revision !== 'string' || !/^[a-f0-9]{40}$/.test(revision)) {
    return response.writeHead(400).end();
  }
  try {
    if (!await authorized(request.headers.authorization, route, workflow.file)) {
      return response.writeHead(401).end();
    }
    await writeFile('/run/ecs-deploy-notify/' + workflow.site, revision + '\n');
    console.log('Queued ' + workflow.site + ' release ' + revision);
    return response.writeHead(202).end();
  } catch (error) {
    console.error('Notification failed:', error.message);
    return response.writeHead(503).end();
  }
}).listen(18889, '127.0.0.1');
