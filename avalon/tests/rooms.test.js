const assert=require('node:assert/strict');const {Rooms}=require('../server/rooms');
function setup(count=5,settings={}){const rooms=new Rooms();const ids=Array.from({length:count},(_,i)=>'player-'+i);let state=rooms.create(ids[0],{count,...settings},'玩家0');const code=state.code;for(let i=1;i<count;i++)rooms.join(ids[i],code,'玩家'+i);let sequence=0;const send=(i,cmd,payload={})=>rooms.command(ids[i],code,cmd,payload,'request-'+(++sequence),rooms.get(code).revision);ids.forEach((_,i)=>send(i,'ready',{ready:true}));send(0,'start');ids.forEach((_,i)=>send(i,'identity'));return {rooms,ids,code,send,get:()=>rooms.get(code)};}
function ack(f){if(['voteResult','missionResult'].includes(f.get().game.phase)){const phase=f.get().game.phase;const deadline=f.get().resultUntil;assert.throws(()=>f.send(0,'ack'));f.rooms.advance(f.get(),deadline-1);assert.equal(f.get().game.phase,phase);f.rooms.advance(f.get(),deadline);return;}for(let i=0;i<f.ids.length;i++)f.send(i,'ack');}
function team(f){const g=f.get().game;f.send(g.captain,'team',{team:Array.from({length:g.teamSize()},(_,i)=>i)});}
for(const count of [5,10]){
 const f=setup(count,{showVotes:false});assert.equal(f.get().game.phase,'team');assert.throws(()=>f.send((f.get().game.captain+1)%count,'team',{team:[0,1]}));team(f);
 assert.throws(()=>f.send(0,'vote',{approve:'yes'}));f.send(0,'vote',{approve:true});assert.throws(()=>f.send(0,'vote',{approve:true}));
 const own=f.rooms.poll(f.ids[0],f.code);assert.equal(own.progress.votes,1);assert.equal(own.lastVote,null);assert.equal('assigned' in own,false);assert.equal('votes' in own,false);assert.equal(own.players.some(p=>'role' in p||'id' in p),false);
 for(let i=1;i<count;i++)f.send(i,'vote',{approve:true});assert.equal(f.get().game.phase,'voteResult');const result=f.rooms.poll(f.ids[0],f.code);assert.equal(result.lastVote.details,null);assert.equal(result.events.some(e=>e.type==='vote'&&e.details!==null),false);ack(f);
 const g=f.get().game;const good=g.assigned.findIndex(r=>['梅林','派西维尔','忠臣'].includes(r));if(g.team.includes(good))assert.throws(()=>f.send(good,'mission',{choice:'fail'}));
 for(const i of g.team)f.send(i,'mission',{choice:'success'});assert.equal(g.good,1);assert.equal(g.phase,'missionResult');ack(f);assert.equal(g.phase,'team');
 assert.throws(()=>f.rooms.poll('intruder',f.code));assert.throws(()=>f.rooms.command(f.ids[0],f.code,'ready',{},'request-stale',0));
}
const five=setup();for(let n=0;n<5;n++){team(five);for(let i=0;i<5;i++)five.send(i,'vote',{approve:false});if(n<4)ack(five);}assert.equal(five.get().game.winner,'evil');
const skip=setup(5,{rejectMode:'skip',limit:2});for(let n=0;n<2;n++){team(skip);for(let i=0;i<5;i++)skip.send(i,'vote',{approve:false});ack(skip);}assert.equal(skip.get().game.skip,true);team(skip);assert.equal(skip.get().game.phase,'mission');assert.equal(skip.get().game.rejects,0);
const kill=setup(5,{anytime:true});const assassin=kill.get().game.assigned.indexOf('刺客'),merlin=kill.get().game.assigned.indexOf('梅林');assert.throws(()=>kill.send(merlin,'kill',{target:assassin}));kill.send(assassin,'kill',{target:merlin});assert.equal(kill.get().game.winner,'evil');assert.throws(()=>kill.send(assassin,'kill',{target:merlin}));
const idem=setup();team(idem);const rev=idem.get().revision;idem.rooms.command(idem.ids[0],idem.code,'vote',{approve:true},'idempotent-vote',rev);idem.rooms.command(idem.ids[0],idem.code,'vote',{approve:true},'idempotent-vote',rev);assert.equal(Object.keys(idem.get().votes).length,1);
console.log('多人规则与隐私检查通过：5/10人、独立提交、权限、隐藏明细、否决、免投、刺杀、重复请求');

assert.equal(kill.rooms.poll(kill.ids[0],kill.code).revealedRoles.length,5);const privateRoom=setup();assert.equal(privateRoom.rooms.poll(privateRoom.ids[0],privateRoom.code).revealedRoles,null);console.log('结算公开全部身份、进行中不公开检查通过');
