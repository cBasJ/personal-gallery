const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Network, cloudUrl } = require('../src/network');

function client() {
 const storage = new Map([
  ['avalonServer', 'http://127.0.0.1:8787'],
  ['avalonToken', 'previous-token'],
  ['avalonRoom', '1234']
 ]);
 const requests = [];
 const wx = {
  getStorageSync: key => storage.get(key),
  setStorageSync: (key, value) => storage.set(key, value),
  removeStorageSync: key => storage.delete(key),
  request: options => requests.push(options)
 };
 return { network: new Network(wx, () => {}, () => {}), storage, requests };
}

test('restoring the default endpoint discards the previous room and session', async () => {
 const { network, storage, requests } = client();
 const inFlight = network.resume();
 network.setEndpoint('');
 assert.equal(network.url, network.defaultUrl);
 assert.equal(network.code, '');
 assert.equal(network.token, '');
 assert.equal(storage.size, 0);
 requests[0].success({ statusCode: 200, data: { code: '1234' } });
 await assert.rejects(inFlight, /联机地址已更改/);
 assert.equal(await network.resume(), false);
});

test('the connection check uses the selected endpoint and reports domain errors', async () => {
 const { network, requests } = client();
 assert.throws(() => network.setEndpoint('https://'), /有效/);
 network.setEndpoint(' https://example.com/ ');

 const checked = network.checkHealth();
 assert.equal(requests[0].url, 'https://example.com/health');
 assert.equal(requests[0].method, 'GET');
 assert.equal(requests[0].header.Authorization, undefined);
 requests[0].success({ statusCode: 200, data: { ok: true } });
 await checked;

 const blocked = network.checkHealth();
 requests[1].fail({ errMsg: 'request:fail url not in domain list' });
 await assert.rejects(blocked, /request 合法域名/);
});

test('creating retries a timed-out session once without retrying the room mutation', async () => {
 const { network, requests, storage } = client();
 network.setEndpoint('');
 const nextRequest=()=>new Promise(resolve=>setImmediate(resolve));
 const enter=network.enter('create',{name:'测试玩家'});
 requests[0].fail({errMsg:'request:fail timeout'});
 await nextRequest();
 assert.equal(requests[1].url,requests[0].url);
 requests[1].success({statusCode:200,data:{token:'new-token'}});
 await nextRequest();
 assert.match(requests[2].url,/\/api\/create$/);
 assert.equal(requests[2].header.Authorization,'Bearer new-token');
 requests[2].fail({name:'AbortError'});
 await assert.rejects(enter,{code:'ETIMEDOUT'});
 assert.equal(requests.length,3);
 assert.equal(storage.get('avalonToken'),'new-token');
});

test('logging in stops after a second timeout', async () => {
 const { network, requests } = client();
 network.setEndpoint('');
 const login=network.login();
 requests[0].fail({errMsg:'request:fail timeout'});
 await new Promise(resolve=>setImmediate(resolve));
 requests[1].fail({errMsg:'request:fail timeout'});
 await assert.rejects(login,{code:'ETIMEDOUT'});
 assert.equal(requests.length,2);
});

test('an expired token renews within one create action and overlapping entry is blocked',async()=>{
 const { network, requests, storage }=client();
 const update=()=>new Promise(resolve=>setImmediate(resolve));
 const entering=network.enter('create',{name:'测试玩家'});
 try{
  await assert.rejects(network.enter('create',{}),/正在进入房间/);
  assert.match(requests[0].url,/\/api\/create$/);
  requests[0].success({statusCode:401,data:{error:'登录已过期'}});
  await update();
  assert.ok(!storage.has('avalonRoom'));
  assert.match(requests[1].url,/\/api\/session$/);
  requests[1].success({statusCode:200,data:{token:'fresh-token'}});
  await update();
  assert.match(requests[2].url,/\/api\/create$/);
  assert.equal(requests[2].header.Authorization,'Bearer fresh-token');
  requests[2].success({statusCode:200,data:{code:'3928'}});
  assert.equal((await entering).code,'3928');
  assert.equal(requests.length,3);
 }finally{network.stop();}
});

test('the retired default migrates on online browser previews without discarding custom settings',()=>{
 for(const platform of ['browser']){
  const {network:initial,storage}=client();
  const wx={...initial.wx,defaultServerUrl:cloudUrl};
  const open=()=>new Network(wx,()=>{},()=>{});
  storage.set('avalonEndpointVersion','cloud-v2');
  storage.set('avalonServer','https://express-daui-353744-13-1540509727.sh.run.tcloudbase.com/');
  const network=open();
  assert.equal(network.url,cloudUrl);
  assert.equal(network.usesCloudContainer,false);
  assert.ok(!storage.has('avalonRoom')&&!storage.has('avalonToken'));
  storage.set('avalonEndpointVersion','cloud-v2');
  storage.set('avalonServer','https://custom.example.com');
  storage.set('avalonToken','custom-token');
  const custom=open();
  assert.equal(custom.url,'https://custom.example.com');
  assert.equal(custom.token,'custom-token');
  assert.equal(custom.usesCloudContainer,false);
 }
});

test('two browser tabs share initial login and recover one server identity', async () => {
 const storage=new Map();
 let queue=Promise.resolve(),issued=0;
 const adapter={
  getStorageSync:key=>storage.get(key),
  setStorageSync:(key,value)=>storage.set(key,value),
  removeStorageSync:key=>storage.delete(key),
  withSessionLock(fn){const next=queue.then(fn);queue=next.catch(()=>{});return next;},
  request(options){issued++;queueMicrotask(()=>options.success({statusCode:200,data:{token:'shared-token'}}));},
 };
 const first=new Network(adapter,()=>{},()=>{});
 const second=new Network(adapter,()=>{},()=>{});
 await Promise.all([first.login(),second.login()]);
 assert.equal(issued,1);
 assert.equal(first.token,second.token);
 first.accept({code:'1234',revision:1});
 const reopened=new Network(adapter,()=>{},()=>{});
 assert.equal(reopened.token,first.token);
 assert.equal(reopened.code,'1234');
 first.accept({left:true});
 assert.equal(new Network(adapter,()=>{},()=>{}).code,'');
});

test('an already open tab rejoins with the shared identity even after a nickname change', async () => {
 const storage=new Map([['avalonToken','old-token']]);
 let join;
 const adapter={
  getStorageSync:key=>storage.get(key),
  setStorageSync:(key,value)=>storage.set(key,value),
  removeStorageSync:key=>storage.delete(key),
  withSessionLock:fn=>fn(),
  request(options){
   join=options;
   options.success({statusCode:200,data:{code:'1234',revision:1,seat:0}});
  },
 };
 const stale=new Network(adapter,()=>{},()=>{});
 storage.set('avalonToken','shared-token');
 storage.set('avalonRoom','1234');
 const state=await stale.enter('join',{code:'1234',name:'不同昵称'});
 try{
  assert.equal(join.header.Authorization,'Bearer shared-token');
  assert.equal(state.seat,0);
 }finally{stale.stop();}
});
