const { avatars } = require('../src/avatars');
const { randomInteger } = require('../src/secure-random');
const { createGame } = require('../src/state');
const evil = role => ['刺客','莫甘娜','莫德雷德','奥伯伦','爪牙'].includes(role);
class Rooms {
 constructor({ scheduleResults = true } = {}){this.rooms=new Map();this.membership=new Map();this.scheduleResults=scheduleResults;}
 get(code){const room=this.rooms.get(code);if(!room)throw Error('房间不存在');return room;}
 player(room,id){const p=room.players.find(p=>p.id===id);if(!p)throw Error('你不在此房间');return p;}
 host(room,id){if(room.host!==id)throw Error('仅房主可以操作');}
 create(id,settings={},name='玩家'){
  if(this.membership.has(id))throw Error('请先离开当前房间');
  const game=createGame();this.settings(game,settings);
  let code;do{code=String(randomInteger(1000,10000));}while(this.rooms.has(code));
  const room={code,host:id,players:[{id,name:this.name(name),avatar:this.availableAvatar([]),ready:false,seen:false,lastSeen:Date.now()}],game,revision:1,votes:{},missions:{},acks:new Set(),events:[],requests:new Map(),updated:Date.now()};
  this.rooms.set(code,room);this.membership.set(id,code);return this.view(room,id);
 }
 availableAvatar(players){const free=avatars.filter(a=>!players.some(p=>p.avatar===a.id));if(!free.length)throw Error('暂无可用头像');return free[randomInteger(0,free.length)].id;}
 ensureAvatars(r){const used=[];for(const p of r.players){p.memberKey ||= crypto.randomUUID();if(!avatars.some(a=>a.id===p.avatar)||used.some(q=>q.avatar===p.avatar))p.avatar=this.availableAvatar(used);used.push(p);}}
 name(value){if(typeof value!=='string'||!value.trim()||value.trim().length>12)throw Error('昵称需为1–12个字符');return value.trim();}
 settings(g,s){
  const next={count:g.count,mode:g.mode,showVotes:g.showVotes,rejectMode:g.rejectMode,limit:g.limit,anytime:g.anytime,custom:g.custom.slice(),...s};
  if(!Number.isInteger(next.count)||next.count<5||next.count>10)throw Error('人数需为5–10');
  if(!['基础','经典','自定义'].includes(next.mode)||!['five','skip'].includes(next.rejectMode))throw Error('规则配置无效');
  if(typeof next.showVotes!=='boolean'||typeof next.anytime!=='boolean'||!Number.isInteger(next.limit)||next.limit<1||next.limit>5)throw Error('规则配置无效');
  if(!Array.isArray(next.custom)||next.custom.some(r=>!['梅林','派西维尔','忠臣','刺客','莫甘娜','莫德雷德','奥伯伦','爪牙'].includes(r)))throw Error('角色无效');
  for(const key of ['count','mode','showVotes','rejectMode','limit','anytime','custom'])g[key]=next[key];
  const error=g.validateRoles();if(error)throw Error(error.replace('（演示规则）',''));
 }
 join(id,code,name){
  const r=this.get(code);if(this.membership.has(id)&&this.membership.get(id)!==code)throw Error('请先离开当前房间');
  if(r.players.some(p=>p.id===id))return this.poll(id,code);
  if(r.game.phase!=='lobby')throw Error('游戏已经开始');
  const nickname=this.name(name);
  this.pruneLobby(r,Date.now(),nickname);
  if(r.players.some(p=>p.name===nickname))throw Error('该昵称已在房间内，请使用原页面重连或换一个昵称');
  if(r.players.length>=r.game.count)throw Error('房间已满');
  if(!r.players.length)r.host=id;
  r.players.push({id,name:nickname,avatar:this.availableAvatar(r.players),ready:false,seen:false,lastSeen:Date.now()});this.membership.set(id,code);this.touch(r);return this.view(r,id);
 }
 touch(r){r.updated=Date.now();r.revision++;this.syncStage(r);}
 event(r,type,data){r.events.push({id:r.events.length+1,type,...data});}
 stageKey(r){return [r.game.phase,r.game.round,r.game.captain,r.events.length,r.game.phase==='lobby'?JSON.stringify([r.game.count,r.game.mode,r.game.showVotes,r.game.rejectMode,r.game.limit,r.game.anytime,r.game.custom]):''].join(':');}
 syncStage(r,now=Date.now()){const key=this.stageKey(r);if(key!==r.stageKey){r.stageKey=key;r.stageAt=now;}}
 resetLobby(r,reason,now=Date.now()){
  if(!r.players.some(p=>p.id===r.host))r.host=r.players[0].id;
  const old=r.game,next=createGame();for(const k of ['count','mode','showVotes','rejectMode','limit','anytime','custom'])next[k]=old[k];r.game=next;
  r.players.forEach(p=>{p.ready=false;p.seen=false;});r.votes={};r.missions={};r.acks.clear();r.events=[];r.lastVote=null;r.lastMission=null;r.pending=null;r.resultUntil=null;r.returnVote=null;r.notice=reason;this.syncStage(r,now);this.touch(r);
 }
 settleReturn(r,now=Date.now()){
  const v=r.returnVote;if(!v)return;
  const inactive=now>=v.deadline?v.ids.filter(id=>!Object.hasOwn(v.answers,id)):[];
  for(const id of inactive)v.answers[id]=true;
  const yes=v.ids.filter(id=>v.answers[id]===true).length,pending=v.ids.filter(id=>!Object.hasOwn(v.answers,id)).length,needed=Math.floor(v.ids.length/2)+1;
  if(yes>=needed){for(const id of inactive){this.membership.delete(id);(r.kicked||(r.kicked=[])).push(id);}r.players=r.players.filter(p=>!inactive.includes(p.id));this.resetLobby(r,inactive.length?'返回大厅，2分钟未回应的玩家已退出房间':'返回大厅申请获严格过半同意，已返回大厅',now);}
  else if(yes+pending<needed){r.returnVote=null;r.notice='返回大厅申请未获过半同意，继续游戏';r.stageAt=now;this.touch(r);}
 }
 pruneLobby(r,now,rejoiningName){
  if(r.game.phase!=='lobby')return;
  const expired=r.players.filter(p=>now-p.lastSeen >= (p.name===rejoiningName?35000:60000));
  if(!expired.length)return;
  const ids=new Set(expired.map(p=>p.id));
  for(const id of ids)this.membership.delete(id);
  r.kicked=[...new Set([...(r.kicked||[]),...ids])].slice(-100);
  r.players=r.players.filter(p=>!ids.has(p.id));
  if(ids.has(r.host))r.host=r.players[0]?.id??null;
  this.touch(r);
 }
 watchdog(r,now){
  this.pruneLobby(r,now);
  this.syncStage(r,now);if(['lobby','ended'].includes(r.game.phase))return;
  if(r.returnVote)this.settleReturn(r,now);
 }
 ackPhase(r,phase,next){r.pending=next;r.game.phase=phase;r.acks=new Set();r.resultUntil=Date.now()+3000;if(this.scheduleResults&&['voteResult','missionResult'].includes(phase)){const deadline=r.resultUntil;const timer=setTimeout(()=>{if(r.resultUntil===deadline)this.advance(r);},3005);if(timer.unref)timer.unref();}}
 advance(r,now=Date.now()){this.watchdog(r,now);if(['voteResult','missionResult'].includes(r.game.phase)&&r.resultUntil!==null&&now>=r.resultUntil){r.game.phase=r.pending;r.pending=null;r.resultUntil=null;r.acks.clear();this.touch(r);}}
 command(id,code,command,payload={},requestId,revision,actionStage){
  const r=this.get(code),p=this.player(r,id);p.lastSeen=Date.now();this.advance(r);
  if(typeof requestId!=='string'||requestId.length<8||requestId.length>128)throw Error('缺少有效请求标识');
  const requestKey=id+':'+requestId;if(r.requests.has(requestKey))return this.view(r,id);
  if(revision!==r.revision&&!(actionStage===this.stageKey(r)&&['vote','mission','identity','avatar','ready','previewTeam','team'].includes(command)))throw Error('房间状态已更新，请重试');
  this.ensureAvatars(r);
  const g=r.game,seat=r.players.indexOf(p);
  switch(command){
   case 'avatar': if(g.phase!=='lobby')throw Error('仅在房间大厅可以更换头像');if(!avatars.some(a=>a.id===payload.avatar))throw Error('头像无效');if(r.players.some(other=>other.id!==id&&other.avatar===payload.avatar))throw Error('头像已被其他玩家使用，请重新选择');p.avatar=payload.avatar;break;
   case 'ready': if(g.phase!=='lobby')throw Error('游戏已开始');if(typeof payload.ready!=='boolean')throw Error('准备状态无效');p.ready=payload.ready;break;
   case 'settings': {this.host(r,id);if(g.phase!=='lobby')throw Error('游戏已开始');if(payload.count<r.players.length)throw Error('人数不能少于现有成员');const candidate=createGame();Object.assign(candidate,{count:g.count,mode:g.mode,showVotes:g.showVotes,rejectMode:g.rejectMode,limit:g.limit,anytime:g.anytime,custom:g.custom.slice()});this.settings(candidate,payload);for(const k of ['count','mode','showVotes','rejectMode','limit','anytime','custom'])g[k]=candidate[k];r.players.forEach(p=>p.ready=false);break;}
   case 'start': this.host(r,id);if(g.phase!=='lobby')throw Error('已开始');if(r.players.length!==g.count||r.players.some(p=>!p.ready))throw Error('需满员且所有人准备');if(g.validateRoles())throw Error(g.validateRoles());g.start();g.captain=randomInteger(0,r.players.length);g.assigned=g.roles().slice();for(let i=g.assigned.length-1;i>0;i--){const j=randomInteger(0,i+1);[g.assigned[i],g.assigned[j]]=[g.assigned[j],g.assigned[i]];}g.phase='identity';r.players.forEach(p=>p.seen=false);r.votes={};r.missions={};r.events=[];r.lastVote=null;r.lastMission=null;r.notice='';r.returnVote=null;break;
   case 'identity': if(g.phase!=='identity')throw Error('当前不是身份确认阶段');p.seen=true;if(r.players.every(p=>p.seen))g.phase='team';break;
   case 'previewTeam': {
    if(g.phase!=='team'||seat!==g.captain)throw Error('仅当前队长可预选队员');
    const team=payload.team;
    if(!Array.isArray(team)||team.length>g.teamSize()||new Set(team).size!==team.length||team.some(i=>!Number.isInteger(i)||i<0||i>=r.players.length))throw Error('预选队伍无效');
    r.teamPreview={stage:this.stageKey(r),team:team.slice()};break;
   }
   case 'team': if(g.phase!=='team'||seat!==g.captain)throw Error('仅当前队长可组队');if(!Array.isArray(payload.team))throw Error('队伍无效');const old=g.team;g.team=payload.team;try{g.submitTeam();}catch(e){g.team=old;throw e;}r.votes={};r.missions={};this.event(r,'team',{round:g.round,team:g.team.slice(),captain:g.captain,skip:g.phase==='mission'});break;
   case 'vote': {
    if(g.phase!=='vote')throw Error('当前不是投票阶段');if(typeof payload.approve!=='boolean')throw Error('投票无效');if(Object.hasOwn(r.votes,id))throw Error('你已投票');r.votes[id]=payload.approve;
    if(Object.keys(r.votes).length===r.players.length){const values=r.players.map(p=>r.votes[p.id]),yes=values.filter(Boolean).length;const approved=yes>r.players.length/2;g.resolveVote(approved);r.lastVote={approved,yes,no:r.players.length-yes,details:g.showVotes?values:null};this.event(r,'vote',{round:g.round,...r.lastVote});if(g.phase!=='ended')this.ackPhase(r,'voteResult',g.phase);}
    break;
   }
   case 'mission': {
    if(g.phase!=='mission'||!g.team.includes(seat))throw Error('仅任务队员可提交');if(!['success','fail'].includes(payload.choice))throw Error('任务选择无效');if(payload.choice==='fail'&&!evil(g.assigned[seat]))throw Error('好人不能提交失败');if(Object.hasOwn(r.missions,id))throw Error('你已提交');r.missions[id]=payload.choice;
    if(Object.keys(r.missions).length===g.team.length){const fails=Object.values(r.missions).filter(v=>v==='fail').length;const round=g.round;g.resolveMission(fails);r.lastMission={round,success:g.lastSuccess,fails,total:g.team.length};this.event(r,'mission',{...r.lastMission,team:g.team.slice()});if(g.phase!=='ended')this.ackPhase(r,'missionResult',g.phase);}
    break;
   }
   case 'requestLobby': this.host(r,id);if(['lobby','ended'].includes(g.phase))throw Error('当前无需申请');if(r.returnVote)throw Error('已有返回大厅申请');r.returnVote={ids:r.players.map(p=>p.id),answers:{[id]:true},deadline:Date.now()+120000};break;
   case 'answerLobby': if(!r.returnVote)throw Error('申请已结束');if(typeof payload.agree!=='boolean')throw Error('回应无效');if(Object.hasOwn(r.returnVote.answers,id))throw Error('你已回应');r.returnVote.answers[id]=payload.agree;this.settleReturn(r);break;
   case 'ack': throw Error('所有结果会自动关闭，无需确认');
   case 'kill': if(g.assigned[seat]!=='刺客')throw Error('只有刺客可以刺杀');if(!Number.isInteger(payload.target)||payload.target<0||payload.target>=g.count||payload.target===seat)throw Error('目标无效');if(['voteResult','missionResult'].includes(g.phase)&&g.anytime){const prior=g.phase;g.phase='team';try{g.kill(payload.target);}catch(e){g.phase=prior;throw e;}}else g.kill(payload.target);this.event(r,'kill',{target:payload.target,winner:g.winner});break;
   case 'restart': this.host(r,id);if(g.phase!=='ended')throw Error('本局未结束');g.phase='lobby';g.assigned=[];g.history=[];r.players.forEach(p=>{p.ready=false;p.seen=false;});r.votes={};r.missions={};r.events=[];r.lastVote=null;r.lastMission=null;r.notice='';r.returnVote=null;break;
   case 'kick': {this.host(r,id);if(g.phase!=='lobby')throw Error('只能在等待房间移出玩家');const target=r.players.find(q=>q.memberKey===payload.memberKey);if(!target||target.id===id)throw Error('请选择其他玩家');r.players=r.players.filter(q=>q.id!==target.id);this.membership.delete(target.id);(r.kicked||(r.kicked=[])).push(target.id);break;}
   case 'leave': if(!['lobby','ended'].includes(g.phase))throw Error('对局中暂不允许退出，请重连继续');r.players=r.players.filter(p=>p.id!==id);this.membership.delete(id);if(!r.players.length){this.rooms.delete(code);return {left:true};}if(r.host===id)r.host=r.players[0].id;break;
   default: throw Error('未知操作');
  }
  r.requests.set(requestKey,true);if(r.requests.size>2000)r.requests.delete(r.requests.keys().next().value);this.touch(r);return command==='leave'?{left:true}:this.view(r,id);
 }
 view(r,id){
  this.ensureAvatars(r);
  this.advance(r);const p=this.player(r,id),g=r.game,seat=r.players.indexOf(p),role=g.assigned[seat]||null;
  const visible=[];if(role==='梅林')g.assigned.forEach((r,i)=>{if(evil(r)&&r!=='莫德雷德')visible.push({seat:i,kind:'evil'});});
  else if(role==='派西维尔')g.assigned.forEach((r,i)=>{if(['梅林','莫甘娜'].includes(r))visible.push({seat:i,kind:'merlinCandidate'});});
  else if(evil(role)&&role!=='奥伯伦')g.assigned.forEach((r,i)=>{if(i!==seat&&evil(r)&&r!=='奥伯伦')visible.push({seat:i,kind:'ally'});});
  return {notice:r.notice||'',returnVote:r.returnVote?{deadline:r.returnVote.deadline,agreed:Object.values(r.returnVote.answers).filter(Boolean).length,total:r.returnVote.ids.length,needed:Math.floor(r.returnVote.ids.length/2)+1,answer:r.returnVote.answers[id]??null,responded:Object.hasOwn(r.returnVote.answers,id)}:null,actionDeadline:null,revealedRoles:g.phase==='ended'?g.assigned.map((role,seat)=>({seat,role})):null,resultUntil:r.resultUntil||null,code:r.code,revision:r.revision,actionStage:this.stageKey(r),host:r.host===id,seat,players:r.players.map((p,i)=>({seat:i,...(g.phase==='vote'?{voted:Object.hasOwn(r.votes,p.id)}:{}),...(g.phase==='mission'&&g.team.includes(i)?{missionSubmitted:Object.hasOwn(r.missions,p.id)}:{}),memberKey:p.memberKey,name:p.name,avatar:p.avatar,host:p.id===r.host,ready:p.ready,seen:p.seen,online:Date.now()-p.lastSeen<20000})),settings:{count:g.count,mode:g.mode,showVotes:g.showVotes,rejectMode:g.rejectMode,limit:g.limit,anytime:g.anytime,custom:g.mode==='自定义'?g.roles():[]},phase:g.phase,round:g.round,captain:g.captain,previewTeam:g.phase==='team'&&r.teamPreview?.stage===this.stageKey(r)?r.teamPreview.team.slice():[],team:g.team.slice(),teamSize:g.teamSize(),threshold:g.failThreshold(),good:g.good,evil:g.evil,rejects:g.rejects,skip:g.skip,winner:g.winner||null,reason:g.reason||'',me:{role,visible,seen:p.seen,voted:Object.hasOwn(r.votes,id),missionSubmitted:Object.hasOwn(r.missions,id),ack:r.acks.has(id)},progress:{votes:Object.keys(r.votes).length,missions:Object.keys(r.missions).length,acks:r.acks.size},lastVote:r.lastVote,lastMission:r.lastMission,events:r.events.slice(-60)};
 }
 poll(id,code){const r=this.get(code);if(r.kicked?.includes(id)&&!r.players.some(p=>p.id===id))return {left:true,reason:'你已被房主移出房间'};const p=this.player(r,id);p.lastSeen=Date.now();this.advance(r);return r.players.includes(p)?this.view(r,id):{left:true,reason:'已离开等待房间'};}
}
module.exports={Rooms};
