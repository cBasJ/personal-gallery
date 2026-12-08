const assert=require('node:assert/strict');const {Network}=require('../src/network');const {server}=require('../server/index');
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const clients=[];try{
 const url='http://127.0.0.1:'+server.address().port;
 for(let i=0;i<5;i++){const storage=new Map([['avalonServer',url]]);const wx={getStorageSync:k=>storage.get(k),setStorageSync:(k,v)=>storage.set(k,v),removeStorageSync:k=>storage.delete(k),request:o=>fetch(o.url,{method:o.method,headers:o.header,body:JSON.stringify(o.data)}).then(async r=>o.success({statusCode:r.status,data:await r.json()})).catch(o.fail)};clients.push(new Network(wx,()=>{},e=>{throw e;}));}
 await clients[0].enter('create',{name:'玩家0',settings:{count:5,showVotes:false}});const code=clients[0].code;
 for(let i=1;i<5;i++)await clients[i].enter('join',{name:'玩家'+i,code});clients.forEach(c=>c.stop());
 const refresh=async c=>c.accept(await c.request('poll',{code}));
 const send=async(i,cmd,payload)=>{await refresh(clients[i]);return clients[i].command(cmd,payload);};
 for(let i=0;i<5;i++)await send(i,'ready',{ready:true});await send(0,'start');for(let i=0;i<5;i++)await send(i,'identity');
 for(let round=0;round<3;round++){
  const current=await refresh(clients[0]);await send(current.captain,'team',{team:[0,1,2].slice(0,current.teamSize)});
  for(let i=0;i<5;i++)await send(i,'vote',{approve:true});assert.equal(clients[4].state.lastVote.details,null);
  await new Promise(r=>setTimeout(r,3050));const mission=await refresh(clients[0]);for(const i of mission.team)await send(i,'mission',{choice:'success'});await new Promise(r=>setTimeout(r,3050));await refresh(clients[0]);
 }
 for(const c of clients)await refresh(c);assert.equal(clients[0].state.phase,'assassinate');const assassin=clients.findIndex(c=>c.state.me.role==='刺客'),merlin=clients.findIndex(c=>c.state.me.role==='梅林');await send(assassin,'kill',{target:merlin});for(const c of clients){await refresh(c);assert.equal(c.state.phase,'ended');assert.equal(c.state.winner,'evil');}
 console.log('五个独立客户端完整联机检查通过：建房、加入、准备、发牌、三轮投票任务、刺杀终局');
 }finally{clients.forEach(c=>c.stop());await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
