const {render}=require('./figma-view');
const {createGame}=require('./state');
const fallback={};
function renderLive(v){
 const r=v.state,u=v.ui||fallback;
 if(u.phase!==r.phase||u.round!==r.round){if(u.closeTimer)clearTimeout(u.closeTimer);u.closeTimer=null;Object.assign(u,{phase:r.phase,round:r.round,choice:null,missionChoice:null,target:null,confirmKill:false,overlay:null,dismissed:false,reviewRound:null,reviewIndex:0,draft:null,localError:null});}
 if(u.voteRoom!==r.code||r.phase==='lobby'){
  clearTimeout(u.voteTimer);
  Object.assign(u,{voteRoom:r.code,voteTimer:null,voteQueue:[],lastVoteEvent:null});
 }
 const votes=r.events.filter(event=>event.type==='vote');
 const latestVote=votes.at(-1);
 if(latestVote&&latestVote.id!==u.lastVoteEvent){
  const newVotes=u.lastVoteEvent===null?(r.phase==='voteResult'?[latestVote]:[]):votes.filter(event=>event.id>u.lastVoteEvent);
  u.voteQueue.push(...newVotes);
  u.lastVoteEvent=latestVote.id;
 }else if(!latestVote&&r.phase==='voteResult'&&r.lastVote&&u.lastVoteEvent!==r.resultUntil){
  u.lastVoteEvent=r.resultUntil;
  u.voteQueue.push(r.lastVote);
 }else if(!latestVote&&u.lastVoteEvent===null&&r.phase!=='lobby'){
  u.lastVoteEvent=0;
 }
 function closeVote(){
  clearTimeout(u.voteTimer);
  u.voteTimer=null;
  u.voteQueue.shift();
  if(u.phase==='voteResult')u.dismissed=true;
  v.refresh();
 }
 const shownVote=u.voteQueue[0];
 const voteVisible=!v.backgrounded&&!r.returnVote&&!v.drawer;
 if(shownVote&&voteVisible&&!u.voteTimer){
  u.voteTimer=setTimeout(closeVote,3000);
  u.voteTimer.unref?.();
 }
 if(u.voteTimer&&!voteVisible){clearTimeout(u.voteTimer);u.voteTimer=null;}
 if(r.phase==='ended'&&!shownVote&&!u.closeTimer&&!u.dismissed){u.closeTimer=setTimeout(()=>{u.dismissed=true;v.refresh();},3000);u.closeTimer.unref?.();}

 const names=Array.from({length:r.settings.count},(_,i)=>r.players[i]?r.players[i].name:'');
 const g=createGame();Object.assign(g,r.settings,{phase:r.phase,round:r.phase==='missionResult'&&r.lastMission?r.lastMission.round:r.round,captain:r.captain,team:r.team,good:r.good,evil:r.evil,rejects:r.rejects,skip:r.skip,winner:r.winner,reason:r.reason,assigned:[r.me.role],lastApproved:(shownVote||r.lastVote)?.approved,lastVotes:(shownVote||r.lastVote)?.details||[],lastSuccess:r.lastMission&&r.lastMission.success,history:r.events.map(e=>e.type==='team'?`第${e.round+1}轮组队${e.skip?'（免投票）':''}`:e.type==='vote'?`组队${e.approved?'通过':'被否决'}：${e.yes}赞成 / ${e.no}反对`:e.type==='mission'?`第${e.round+1}轮任务${e.success?'成功':'失败'}`:'刺杀结束')});
 const canKill=r.me.role==='刺客'&&(r.phase==='assassinate'||r.settings.anytime&&['team','vote','voteResult','mission','missionResult'].includes(r.phase));
 if(u.draft)Object.assign(g,u.draft);
 const ownMission=r.team.includes(r.seat);
 const phaseScreen={lobby:'lobby',identity:'identity',team:'game',vote:'vote',voteResult:'voteResult',mission:'mission',missionResult:'missionResult',assassinate:'game',ended:'result'};
 const screen=shownVote&&voteVisible?'voteResult':u.overlay||(u.dismissed&&['voteResult','missionResult','ended'].includes(r.phase)?'game':phaseScreen[r.phase]);
 function repaint(){v.refresh();}
 function action(type,value){
  if(type==='kick'&&r.host&&r.phase==='lobby'){const player=r.players.find(p=>p.memberKey===value);if(player)return v.confirm('将 '+player.name+' 移出房间？',()=>v.send('kick',{memberKey:value}));return;}
  if(type==='requestLobby')return v.confirm('申请返回等待大厅？严格过半同意后返回，2分钟内未回应的玩家将退出房间。',()=>v.send('requestLobby'));
  if(type==='answerLobby')return v.send('answerLobby',{agree:value});
  if(type==='editSettings'&&r.host&&r.phase==='lobby'){u.draft=JSON.parse(JSON.stringify(r.settings));u.overlay='create';u.localError=null;return repaint();}
  if(u.draft){if(type==='count'){if(value<r.players.length){u.localError='目标人数不能少于当前房间人数';return repaint();}u.draft.count=value;u.draft.custom=[];}if(type==='mode')u.draft.mode=value;if(type==='showVotes')u.draft.showVotes=!u.draft.showVotes;if(type==='rejectMode')u.draft.rejectMode=value;if(type==='limit')u.draft.limit=Math.max(1,Math.min(5,u.draft.limit+value));if(type==='anytime')u.draft.anytime=!u.draft.anytime;if(type==='role'){g.cycleRole(value);u.draft.custom=g.custom;}if(type==='saveRoles'){const err=g.validateRoles();if(err){u.localError=err;}else{u.overlay='create';u.localError=null;}}if(type==='saveRoomSettings'){const err=g.validateRoles();if(err){u.localError=err;return repaint();}return Promise.resolve(v.send('settings',u.draft)).then(ok=>{if(ok===true){u.draft=null;u.overlay=null;}repaint();});}return repaint();}
  if(type==='imageLoaded')return (v.queueDraw||v.refresh)();
  if(type==='reviewTask'){u.reviewRound=value;u.reviewIndex=null;return repaint();}
  if(type==='closeReview'){u.reviewRound=null;return repaint();}
  if(type==='reviewStep'){const votes=r.events.filter(e=>e.type==='vote'&&e.round===u.reviewRound);u.reviewIndex=Math.max(0,Math.min(votes.length-1,(u.reviewIndex===null?votes.length-1:u.reviewIndex)+value));return repaint();}
  if(type==='dismissResult'&&shownVote)return closeVote();
  if(type==='dismissResult'){u.dismissed=true;u.overlay=null;return repaint();}
  if(type==='reopenResult'){u.dismissed=false;return repaint();}
  if(type==='drawer')return v.setDrawer(value);
  if(type==='copy')return v.copy(r.code);
  if(type==='historyScroll')return v.scrollTo?.(value);
  if(type==='avatarScroll')return v.scrollTo?.(value);
  if(type==='avatarPicker'&&r.phase==='lobby')return v.setDrawer('avatars');
  if(type==='avatar'&&r.phase==='lobby')return Promise.resolve(v.send('avatar',{avatar:value})).then(ok=>{if(ok===true)v.setDrawer(null);});
  if(type==='ready')return v.send('ready',{ready:!r.players[r.seat].ready});
  if(type==='start')return v.send('start');
  if(type==='team'&&r.phase==='team'&&r.seat===r.captain)return v.select(value);
  if(type==='submitTeam')return v.send('team',{team:v.team});
  if(type==='identity'){u.overlay='identity';v.setReveal(true);return;}
  if(type==='reveal')return v.setReveal(true);
  if(type==='hide'){if(r.phase==='identity'){if(!r.me.seen)v.send('identity');}else{u.overlay=null;v.setReveal(false);}return;}
  if(type==='choice'){u.choice=value;return repaint();}
  if(type==='voteSubmit'&&u.choice!==null)return v.send('vote',{approve:u.choice});
  if(type==='missionChoice'){u.missionChoice=value;return repaint();}
  if(type==='missionSubmit'&&u.missionChoice!==null)return v.send('mission',{choice:u.missionChoice});
  if(type==='voteContinue'||type==='missionContinue')return;
  if(type==='assassinateDemo'&&canKill&&u.overlay==='identity'&&v.revealed){u.target=null;u.confirmKill=false;u.overlay='assassinate';v.setReveal(false);return repaint();}
  if(type==='target'&&canKill&&value!==r.seat){u.target=value;return repaint();}
  if(type==='killConfirm'){u.confirmKill=value;return repaint();}
  if(type==='killFinish'&&canKill&&u.target!==null)return v.send('kill',{target:u.target});
  if(type==='closePopup'){u.overlay=null;return repaint();}
  if(type==='restart'&&r.host)return v.send('restart');
 }
 return render({ctx:v.ctx,w:v.w,h:v.h,motion:v.motion,safe:v.safe||0,scroll:v.scroll||0,screen,game:g,live:r,voteResult:shownVote,editingSettings:!!u.draft,reviewRound:u.reviewRound,reviewIndex:u.reviewIndex,resultDismissed:u.dismissed,names,selected:r.phase==='team'?v.team:r.team,choice:u.choice,missionChoice:u.missionChoice,target:u.target,confirmKill:u.confirmKill,canKill,ownMission,canFail:['刺客','莫甘娜','爪牙','莫德雷德','奥伯伦'].includes(r.me.role),drawer:v.drawer,revealed:v.revealed,voteSubmitted:r.me.voted,missionSubmitted:r.me.missionSubmitted||!ownMission,go:next=>{if(u.draft){if(['create','settings','roles'].includes(next))u.overlay=next;else{u.draft=null;u.overlay=null;}return repaint();}if(next==='assassinate'&&canKill){u.overlay='assassinate';return repaint();}if(next==='home')v.confirm('确定离开房间吗？',()=>v.send('leave'));},act:action,hit:v.hit,clearHits:v.clearHits,titles:{},error:u.localError||(['voteResult','missionResult'].includes(r.phase)&&!r.resultUntil?'联机服务版本过旧，请重启服务':v.error)});
}
module.exports={renderLive};
