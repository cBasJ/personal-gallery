const { Network } = require('./src/network');
const { renderLive } = require('./src/live-view');
const { createGame } = require('./src/state');
const { createMotion } = require('./src/motion');
console.info('[Avalon] 游戏入口已加载');
wx.onError(error => console.error('[Avalon] 游戏运行错误', error));
if (wx.onUnhandledRejection) wx.onUnhandledRejection(event => console.error('[Avalon] 未处理异步错误', event.reason));
const canvas = wx.createCanvas();
const context = canvas.getContext('2d');
let info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
let width = info.windowWidth, height = info.windowHeight;
canvas.width = width * info.pixelRatio; canvas.height = height * info.pixelRatio;
context.scale(info.pixelRatio, info.pixelRatio);
const requestFrame=typeof requestAnimationFrame==='function'?fn=>requestAnimationFrame(fn):canvas.requestAnimationFrame?.bind(canvas);
const motionPreference=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
const motion=createMotion({requestFrame,draw,reduce:()=>!!motionPreference?.matches});
let backgrounded=false;
let returnTimer=null;
let game = createGame(), screen = 'home', targets = [], selected = [], choice = null;
let scroll = 0, contentHeight = height, touchGesture = null, drawQueued = false;
const join = { open:false, code:'', name:'', field:null, nextField:null, keyboardHeight:0, pending:false, error:'' };
const names = ['林默','小屿','阿岚','知夏','川川','星河','小满','阿白','青禾','北辰'];
const titles = {home:'阿瓦隆',create:'创建房间',join:'加入房间',settings:'规则设置',roles:'角色配置',lobby:'房间大厅',identity:'我的身份',game:'队长组队',vote:'组队投票',voteResult:'投票结果',mission:'任务提交',missionResult:'任务结果',assassinate:'刺杀目标',result:'游戏结算',history:'对局记录',rules:'本局规则'};
let revealed = false, returnScreen = 'game';
function go(next) {
 if(next==='lobby'&&!liveState){createRoom();return;}
 if(join.open){
  if(join.pending)return;
  closeJoinKeyboard();
 }
 join.open=next==='join';
 if(join.open)join.error='';
 screen=join.open?'home':next;scroll=0;choice=null;drawer=null;confirmKill=false;draw();
}
function message(label) {wx.showModal({title:'提示',content:label,showCancel:false});}
function resolveVote(approved) {game.resolveVote(approved);go('voteResult');}
let liveUI={};
let liveState=null,liveError='',liveTeam=[],liveRevealed=false,liveKilling=false;
const network=wx.request?new Network(wx,state=>{
 if(state.phase!=='lobby'&&drawer==='avatars'){drawer=null;touchGesture=null;scroll=0;}
 if(state.left){liveState=null;screen='home';if(state.reason)message(state.reason);}
 else{
  if(join.open){join.open=false;closeJoinKeyboard();}
  if(!liveState||liveState.phase!==state.phase){liveTeam=[];liveRevealed=false;liveKilling=false;scroll=0;}
  if(state.phase==='team'&&state.seat===state.captain&&(!liveState||liveState.actionStage!==state.actionStage))liveTeam=(state.previewTeam||[]).slice();
  liveState=state;
 }
 liveError='';draw();
},error=>{liveError=error.message;draw();}):null;
function promptName(){return new Promise(resolve=>wx.showModal({title:'你的昵称',editable:true,placeholderText:'1–12个字符',success:r=>resolve(r.confirm?r.content:null),fail:()=>resolve(null)}));}
async function createRoom(){if(!network)return message('当前环境不支持网络');const name=await promptName();if(!name)return;try{await network.enter('create',{name,settings:{count:game.count,mode:game.mode,showVotes:game.showVotes,rejectMode:game.rejectMode,limit:game.limit,anytime:game.anytime,custom:game.mode==='自定义'?game.roles():[]}});}catch(e){message(e.message);}}

function closeJoinKeyboard(){
 const field=join.field;
 join.field=null;join.nextField=null;join.keyboardHeight=0;
 if(field)wx.hideKeyboard?.({});
}
function updateJoinField(value,syncKeyboard=false){
 const field=join.field;
 if(!field||typeof value!=='string')return;
 const normalized=field==='code'?value.replace(/\D/g,'').slice(0,4):value.slice(0,12);
 join[field]=normalized;join.error='';draw();
 if(syncKeyboard&&field==='code'&&normalized!==value)wx.updateKeyboard?.({value:normalized});
}
function focusJoinField({field,rect}){
 if(!join.open||join.pending||join.field===field)return;
 if(!wx.showKeyboard){join.error='当前环境无法打开键盘';draw();return;}
 if(join.field&&wx.reuseKeyboard){join.field=field;join.error='';wx.positionKeyboardInput?.(rect,field);wx.showKeyboard({defaultValue:join[field],maxLength:field==='code'?4:12});draw();return;}
 if(join.field&&wx.hideKeyboard){
  join.nextField={field,rect};
  wx.hideKeyboard({fail:()=>{join.nextField=null;}});
  return;
 }
 join.field=field;join.error='';motion.finish('join');draw();
 wx.positionKeyboardInput?.(rect,field);
 wx.showKeyboard({defaultValue:join[field],maxLength:field==='code'?4:12,multiple:false,
  confirmType:'done',confirmHold:false,
  fail:()=>{if(join.field===field){closeJoinKeyboard();join.error='无法打开键盘，请重试';draw();}}
 });
}
wx.onKeyboardInput?.(({value})=>updateJoinField(value,true));
wx.onKeyboardConfirm?.(({value})=>updateJoinField(value));
wx.onKeyboardComplete?.(({value}={})=>{
 if(!join.field)return;
 updateJoinField(value);
 const next=join.nextField;
 join.field=null;join.nextField=null;join.keyboardHeight=0;
 if(next)focusJoinField(next);
 else draw();
});
wx.onKeyboardHeightChange?.(({height})=>{
 if(!join.field)return;
 join.keyboardHeight=Math.max(0,height||0);
 draw();
});

async function joinRoom(){
 const name=join.name.trim();
 if(!join.open||join.pending||!/^\d{4}$/.test(join.code)||!name)return;
 closeJoinKeyboard();
 if(!network){join.error='当前环境不支持网络';draw();return;}
 join.pending=true;join.error='';draw();
 try{
  await network.enter('join',{name,code:join.code});
 }catch(error){join.error=error.message;}
 finally{join.pending=false;draw();}
}
function editServer(){
 if(!network)return message('当前环境不支持网络');
 const useCloud=network.usesCloudContainer;
 wx.showModal({title:'联机服务地址',editable:true,placeholderText:useCloud?'微信云托管（默认）':network.url,
  content:'确认后保存并测试连接。留空恢复默认服务。',
  success:async result=>{
   if(!result.confirm)return;
   try{
    network.setEndpoint(result.content||'');
    draw();
    await network.checkHealth();
    message(network.usesCloudContainer?'微信云托管连接正常':'联机服务连接正常');
   }catch(error){message(error.message);}
  }
 });
}
let liveCommandQueue=Promise.resolve();
function liveSend(command,payload){const stage=liveState?.actionStage;const task=liveCommandQueue.then(()=>{if(stage!==liveState?.actionStage)return false;return performLiveSend(command,payload);});liveCommandQueue=task.catch(()=>{});return task;}
async function performLiveSend(command,payload){try{await network.command(command,payload);return true;}catch(e){liveError=e.message;draw();return false;}}
let drawer = null, voteSubmitted = false, missionSubmitted = false, missionChoice = null, target = null, confirmKill = false;
const { render } = require('./src/figma-view');
function act(type, value) {
 if(type==='resumeRoom'){if(!network)return;return network.resume().catch(e=>{if(/房间不存在|不在此房间|会话失效/.test(e.message)){network.code='';network.state=null;network.stop();wx.removeStorageSync('avalonRoom');}message(e.message);draw();});}
 if(type==='server')return editServer();
 if(type==='drawer') {drawer=value;scroll=0;}
 if(type==='preview') {if(['identity','game','vote','voteResult','mission','missionResult','assassinate','result'].includes(value)&&!game.assigned.length){game.start();selected=[1];game.team=[1,2];}voteSubmitted=false;missionSubmitted=false;go(value);return;}
 if(type==='count') {game.count=value;game.custom=[];}
 if(type==='mode') game.mode=value;
 if(type==='showVotes') game.showVotes=!game.showVotes;
 if(type==='rejectMode') game.rejectMode=value;
 if(type==='limit') game.limit=Math.max(1,Math.min(5,game.limit+value));
 if(type==='anytime') game.anytime=!game.anytime;
 if(type==='role') game.cycleRole(value);
 if(type==='saveRoles') {const err=game.validateRoles();if(err)return message(err);return go('create');}
 if(type==='joinField')return focusJoinField(value);
 if(type==='joinRoom')return joinRoom();
 if(type==='closeJoin')return go('home');
 if(type==='start') {const err=game.validateRoles();if(err)return message(err);game.start();selected=[];revealed=false;voteSubmitted=false;missionSubmitted=false;missionChoice=null;target=null;confirmKill=false;returnScreen='game';return go('identity');}
 if(type==='team') {selected=selected.includes(value)?selected.filter(n=>n!==value):selected.length<game.teamSize()?[...selected,value]:selected;}
 if(type==='submitTeam') {game.team=selected.slice();if(game.phase==='team')game.submitTeam();return go(game.phase==='mission'?'mission':'vote');}
 if(type==='identity') {revealed=false;returnScreen=screen;return go('identity');}
 if(type==='reveal') revealed=true;
 if(type==='hide') {revealed=false;return go(returnScreen);}
 if(type==='choice') choice=value;
 if(type==='closePopup'){if(screen==='vote'){go('game');return;}go(game.phase==='assassinate'?'missionResult':'game');return;}
 if(type==='assassinateDemo')return go('assassinate');
 if(type==='voteSubmit') {if(choice===null)return;voteSubmitted=true;}
 if(type==='voteFinish') {voteSubmitted=false;const approved=value!==false;game.lastVotes=Array.from({length:game.count},(_,i)=>approved?i!==2:i===0);game.lastVotes[0]=choice===true;return resolveVote(approved);}
 if(type==='missionChoice') missionChoice=value;
 if(type==='missionSubmit') {if(missionChoice===null)return;missionSubmitted=true;}
 if(type==='missionFinish') {missionSubmitted=false;game.resolveMission(missionChoice==='fail'?game.failThreshold():0);missionChoice=null;return go('missionResult');}
 if(type==='target') target=value;
 if(type==='killConfirm') confirmKill=value;
 if(type==='killFinish') {try{game.kill(target);confirmKill=false;target=null;go('result');}catch(error){message(error.message);}return;}
 if(type==='approve'||type==='reject') {if(choice===null)return message('请先选择');return resolveVote(type==='approve');}
 if(type==='voteContinue') {selected=[];return go(game.phase==='ended'?'result':game.phase==='mission'?'mission':'game');}
 if(type==='mission') {game.resolveMission(value);return go('missionResult');}
 if(type==='missionContinue') {selected=[];return go(game.phase==='ended'?'result':game.phase==='assassinate'?'assassinate':'game');}
 if(type==='kill') return wx.showModal({title:'确认刺杀',content:`刺杀${names[value]}？本局立即结束。`,success:r=>{if(r.confirm){try{game.kill(value);go('result');}catch(error){message(error.message);}}}});
 if(type==='restart') {game.phase='lobby';selected=[];return go('lobby');}
 if(type==='copy') return wx.setClipboardData({data:'8264'});
 draw();
}
function draw(){
 const activeMotion=backgrounded?null:motion;
 activeMotion?.begin();
 try{drawScene(activeMotion);}finally{activeMotion?.end();}
}
function queueDraw(){
 if(!requestFrame)return draw();
 if(drawQueued)return;
 drawQueued=true;
 requestFrame(()=>{drawQueued=false;draw();});
}
function scrollTo(value){
 const next=Math.max(0,Math.min(Math.max(0,contentHeight-height),value));
 if(next===scroll)return;
 scroll=next;queueDraw();
}
function drawScene(activeMotion) {
 if(liveState?.returnVote&&!backgrounded&&!returnTimer)returnTimer=setTimeout(()=>{returnTimer=null;draw();},250);
 targets=[];
 if(liveState){contentHeight=renderLive({ctx:context,w:width,h:height,motion:activeMotion,state:liveState,ui:liveUI,backgrounded,refresh:draw,queueDraw,setReveal:value=>{liveRevealed=value;draw();},scroll,safe:info.safeArea?info.safeArea.top:24,drawer,clearHits:()=>{targets=[];},scrollTo,setDrawer:value=>{drawer=value;scroll=0;touchGesture=null;draw();},error:liveError,team:liveTeam,revealed:liveRevealed,killing:liveKilling,send:liveSend,hit:(x,y,w,h,fn)=>targets.push({x,y,w,h,fn}),reveal:()=>{liveRevealed=!liveRevealed;draw();},select:i=>{liveTeam=liveTeam.includes(i)?liveTeam.filter(n=>n!==i):liveTeam.length<liveState.teamSize?[...liveTeam,i]:liveTeam;draw();liveSend('previewTeam',{team:liveTeam.slice()});},toggleKill:()=>{liveKilling=!liveKilling;draw();},copy:code=>wx.setClipboardData({data:code}),confirm:(content,fn)=>wx.showModal({title:'确认操作',content,success:r=>{if(r.confirm)fn();}})});return;}
 context.save();
 contentHeight=render({ctx:context,w:width,h:height,motion:activeMotion,screen,game,names,selected,choice,go,act,hasRecentRoom:!!(network&&network.code&&network.token),join,drawer,revealed,titles,scroll,voteSubmitted,missionSubmitted,missionChoice,target,confirmKill,safe:info.safeArea?info.safeArea.top:24,clearHits:()=>{targets=[];},hit:(x,y,w,h,fn)=>targets.push({x,y,w,h,fn})});
 context.restore();
}
wx.onTouchStart(({touches:[touch]})=>{
 if(touch)touchGesture={x:touch.clientX,y:touch.clientY,scroll,avatar:drawer==='avatars',dragged:false};
});
wx.onTouchMove?.(({touches:[touch]})=>{
 if(!touch||!touchGesture?.avatar||drawer!=='avatars')return;
 const distance=touch.clientY-touchGesture.y;
 if(!touchGesture.dragged&&Math.abs(distance)<=8)return;
 touchGesture.dragged=true;
 scrollTo(touchGesture.scroll-distance);
});
wx.onTouchEnd(({changedTouches:[touch]})=>{
 const gesture=touchGesture;
 touchGesture=null;
 if(!touch||!gesture)return;
 const delta=touch.clientY-gesture.y;
 if(gesture.dragged||Math.abs(delta)>12)return scrollTo(gesture.scroll-delta);
 if(Math.abs(touch.clientX-gesture.x)>12)return;
 const target=targets.find(t=>touch.clientX>=t.x&&touch.clientX<=t.x+t.w&&touch.clientY>=t.y&&touch.clientY<=t.y+t.h);
 target?.fn();
});
wx.onWheel?.(delta=>scrollTo(scroll+delta));
require('./src/typography').initTypography(draw);
wx.onWindowResize?.(()=>{
 info=wx.getWindowInfo();width=info.windowWidth;height=info.windowHeight;
 canvas.width=width*info.pixelRatio;canvas.height=height*info.pixelRatio;
 context.scale(info.pixelRatio,info.pixelRatio);
 scroll=0;touchGesture=null;closeJoinKeyboard();motion.reset();draw();
});
wx.onTouchCancel?.(()=>{touchGesture=null;});
draw();
console.info('[Avalon] 首页绘制完成');
if(network)network.resume().catch(error=>{liveError=error.message;});
if(wx.onHide)wx.onHide(()=>{backgrounded=true;revealed=false;liveRevealed=false;closeJoinKeyboard();motion.reset();if(network&&!wx.keepConnectionInBackground)network.stop();draw();});
if(wx.onShow)wx.onShow(()=>{backgrounded=false;draw();if(network&&network.code)network.resume().catch(error=>{liveError=error.message;draw();});});
