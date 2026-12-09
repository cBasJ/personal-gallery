const [site, release] = process.argv.slice(2);
if (!['resume', 'avalon'].includes(site) || !/^[a-f0-9]{40}$/.test(release)) {
  throw new Error('Expected a deployment site and release revision');
}

const endpoint = 'https://renyuz.cn/__deploy/' + site;
const issuer = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
issuer.searchParams.set('audience', endpoint);
const tokenResponse = await fetch(issuer, {
  headers: { Authorization: 'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN },
  signal: AbortSignal.timeout(15_000),
});
if (!tokenResponse.ok) throw new Error('OIDC token request failed: ' + tokenResponse.status);
const { value: token } = await tokenResponse.json();

const response = await fetch(endpoint, {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + token, 'X-Release-Revision': release },
  signal: AbortSignal.timeout(20_000),
});
if (response.status !== 202) throw new Error('ECS notification failed: ' + response.status);
console.log('ECS accepted ' + site + ' release ' + release);
