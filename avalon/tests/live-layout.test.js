const assert=require('node:assert/strict');const {test}=require('node:test');const {renderLive}=require('../src/live-view');
const text=[],hits=[],rings=[];let arc;
const ctx=new Proxy({fillText(t,x,y){text.push({t:String(t),x,y});},measureText:s=>({width:String(s).length*12}),createLinearGradient:()=>({addColorStop(){}}),beginPath(){arc=null;},arc(x,y,radius){arc={x,y,radius};},stroke(){if(arc)rings.push({...arc,color:this.strokeStyle});}},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
const r={code:'1234',revision:1,host:true,seat:0,settings:{count:5,mode:'经典',showVotes:true,rejectMode:'five',limit:3,anytime:false,custom:[]},phase:'team',round:0,captain:2,team:[0,1],good:0,evil:0,rejects:0,skip:false,winner:null,reason:'',me:{role:'忠臣',visible:[],seen:true,voted:false,missionSubmitted:false,ack:false},progress:{votes:0,missions:0,acks:0},events:[],players:['甲','乙','丙','丁','戊'].map((name,seat)=>({name,seat,ready:true,online:true,host:seat===0}))};
let revealed=false;const ui={};const v={ctx,w:390,h:844,safe:0,state:r,ui,team:[],scroll:0,clearHits:()=>{hits.length=0;},hit:(x,y,w,h,fn)=>hits.push({x,y,w,h,fn}),refresh(){},setReveal(value){revealed=value;},setDrawer(){},send(){},select(){},copy(){},confirm(){}};
function draw(){text.length=0;hits.length=0;rings.length=0;renderLive({...v,revealed});}
draw();const seats=r.players.map(p=>text.filter(t=>t.t===p.name).at(-1));assert.ok(seats.slice(0,3).every(p=>p.x<195));assert.ok(seats.slice(3).every(p=>p.x>195));assert.ok(seats[0].y<seats[1].y&&seats[1].y<seats[2].y&&seats[3].y<seats[4].y);assert.ok(text.some(p=>p.t==='队长'));
hits.find(t=>t.x===8&&t.w===60).fn();assert.equal(revealed,true);assert.equal(ui.overlay,'identity');draw();assert.ok(text.some(p=>p.t==='忠臣'));assert.ok(!text.some(p=>p.t==='点击查看身份'));
r.phase='mission';draw();assert.ok(text.some(p=>p.t==='任务成功'));assert.ok(!text.some(p=>p.t==='任务失败'));
r.me.role='刺客';draw();const success=text.find(p=>p.t==='任务成功'),fail=text.find(p=>p.t==='任务失败');assert.ok(success.x<fail.x);assert.equal(success.y,fail.y);
r.phase='vote';draw();const yes=text.find(p=>p.t==='赞成'),no=text.find(p=>p.t==='反对');assert.ok(yes.x<no.x);assert.equal(yes.y,no.y);
r.phase='voteResult';r.lastVote={approved:true,yes:3,no:2,details:[true,true,true,false,false]};draw();assert.ok(!text.some(p=>p.t==='确认结果'));assert.ok(!text.some(p=>p.t.includes('秒后自动')));const outside=hits.find(p=>p.x===0&&p.y===0);assert.ok(outside);outside.fn();assert.equal(ui.dismissed,true);
console.log('布局交互检查通过：左侧优先座位、队长标记、身份直接展开、好人单卡、双卡左右布局、结果无确认按钮');

r.phase='team';r.events=[{type:'mission',round:0,success:true},{type:'mission',round:1,success:false}];draw();assert.ok(text.some(p=>p.t==='✓ 成功'));assert.ok(text.some(p=>p.t==='× 失败'));r.settings.count=7;draw();assert.ok(text.some(p=>p.t==='2败'));console.log('任务栏检查通过：完成状态与双失败标记');

r.settings.count=5;r.settings.showVotes=true;r.events=[{type:'vote',round:0,yes:3,no:2,approved:true,details:[true,true,true,false,false]}];draw();const before=JSON.stringify(r);hits.find(t=>t.x===0&&t.y===764&&t.h===80).fn();draw();assert.equal(ui.reviewRound,0);assert.ok(text.some(t=>t.t==='任务 1 · 票型'));assert.ok(text.some(t=>t.t==='反对'));assert.equal(JSON.stringify(r),before);r.settings.showVotes=false;draw();assert.ok(text.some(t=>t.t==='本局不公开个人投票明细'));assert.ok(!text.some(t=>t.t==='反对'));hits.find(t=>t.x===0&&t.y===0).fn();assert.equal(ui.reviewRound,null);console.log('任务票型浮层检查通过：点击打开、只读、明细隐私、点击外部关闭');

r.events.push({type:'mission',round:0,success:false,total:2,fails:1});ui.reviewRound=0;draw();assert.ok(text.some(t=>t.t==='1 成功票 / 1 失败票'));assert.ok(text.some(t=>t.t==='任务失败 · 匿名票型'));assert.ok(text.some(t=>t.t==='本局不公开个人投票明细'));console.log('任务匿名票型检查通过，组队明细隐私不影响任务汇总');

r.phase='lobby';let leaveCount=0,confirmText='',confirmLeave;v.send=cmd=>{if(cmd==='leave')leaveCount++;};v.confirm=(message,fn)=>{confirmText=message;confirmLeave=fn;};draw();const number=text.find(p=>p.t==='1234');assert.equal(number.x,195);assert.ok(!text.some(p=>p.t==='离开房间'));hits.find(p=>p.x===12&&p.w===48&&p.h===48).fn();assert.equal(confirmText,'确定离开房间吗？');assert.equal(leaveCount,0);confirmLeave();assert.equal(leaveCount,1);console.log('大厅顶栏检查通过：房间号居中、退出二次确认、移除底部退出入口');

// Only ready, online players get a green avatar outline, including the host.
r.players[1].ready=false;
r.players[2].online=false;
r.players.length=3;
draw();
const readyRings=()=>rings.filter(ring=>ring.radius===27&&ring.color==='#1f5544');
assert.equal(readyRings().length,1);
assert.ok(text.some(p=>p.t==='房主 · 已准备'));
assert.ok(text.some(p=>p.t==='未准备'));
assert.ok(text.some(p=>p.t==='离线'));
r.players[0].ready=false;r.players[1].ready=true;
draw();
assert.equal(readyRings().length,1);
assert.ok(text.some(p=>p.t==='房主'));
assert.ok(text.some(p=>p.t==='已准备'));
console.log('大厅准备标记检查通过：房主和成员共用绿色边框，取消准备或离线后恢复默认');

// The host can edit a draft in the lobby without changing the shared snapshot.
draw();hits.find(p=>p.x===157&&p.y===698).fn();draw();assert.ok(ui.draft);assert.ok(text.some(p=>p.t==='保存房间设置'));assert.ok(text.some(p=>p.t==='房间设置'));
const oldSettings=JSON.stringify(r.settings);const six=text.find(p=>p.t==='6');const countHit=hits.find(p=>six.x>=p.x&&six.x<=p.x+p.w&&six.y>=p.y&&six.y<=p.y+p.h);countHit.fn();draw();assert.equal(ui.draft.count,6);assert.equal(JSON.stringify(r.settings),oldSettings);
let saved;v.send=(cmd,payload)=>{saved={cmd,payload};return true;};draw();const save=text.find(p=>p.t==='保存房间设置');hits.find(p=>save.x>=p.x&&save.x<=p.x+p.w&&save.y>=p.y&&save.y<=p.y+p.h).fn();assert.equal(saved.cmd,'settings');assert.equal(saved.payload.count,6);
console.log('大厅房主设置入口、草稿编辑及保存交互检查通过');

test('teams and assassination candidates show the players’ portraits and seat numbers', () => {
 const previous=global.wx;
 global.wx={createImage(){return {width:160,height:160,set src(path){this.path=path;this.onload();}};}};
 const portraits=[];
 ctx.drawImage=(image,x,y,w,h)=>{
  if(image.path.startsWith('assets/avatar/'))portraits.push({path:image.path,x:x+w/2,y:y+h/2});
 };
 const state={...r,phase:'team',captain:0,team:[],settings:{...r.settings,count:10},players:Array.from({length:10},(_,seat)=>({seat,name:'玩家'+(seat+1),avatar:seat})),me:{...r.me,role:'刺客'}};
 let drawer;
 const selection=[0,1,3,8,9];
 const view={...v,w:320,h:667,state,ui:{},setDrawer:value=>{drawer=value;},team:selection};
 const paint=()=>{portraits.length=0;text.length=0;hits.length=0;renderLive({...view,drawer});};
 const hasBadge=(seat,portrait)=>text.some(label=>label.t===String(seat+1)&&Math.abs(label.x-portrait.x)<52&&Math.abs(label.y-portrait.y)<25);
 const assertPortraits=(seats,inside)=>{
  for(const seat of seats){
   const suffix='forest-'+String(seat+1).padStart(2,'0')+'.png';
   const image=portraits.find(item=>inside(item)&&item.path.endsWith(suffix));
   assert.ok(image,'头像 '+suffix);
   assert.ok(hasBadge(seat,image),'座位号 '+(seat+1));
  }
 };
 try{
  paint();paint();
  assertPortraits(selection,item=>item.x>103&&item.x<217);
  assert.equal(new Set(portraits.filter(item=>item.x>103&&item.x<217).map(item=>item.y)).size,2);
  assert.ok(!hits.some(item=>item.x===32&&item.w===42));

  state.phase='vote';state.team=selection;paint();
  assertPortraits(selection,item=>item.y===258.5);

  state.phase='assassinate';view.ui={phase:'assassinate',round:state.round,overlay:'assassinate'};paint();
  assertPortraits(state.players.map(p=>p.seat),item=>item.x===65);

  state.phase='lobby';paint();
  hits.find(item=>item.x===32&&item.w===42).fn();
  assert.equal(drawer,'avatars');
  state.phase='team';paint();
  assert.ok(!text.some(label=>label.t==='选择头像'));
 }finally{
  delete ctx.drawImage;
  if(previous===undefined)delete global.wx;
  else global.wx=previous;
 }
});


test('vote result remains visible for three seconds after a late state update', t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const vote={id:2,type:'vote',round:0,approved:true,yes:3,no:2,details:[true,true,true,false,false]};
 const state={...r,phase:'vote',events:[]};
 const view={...v,state,ui:{}};
 const paint=()=>{text.length=0;hits.length=0;renderLive(view);};
 paint();
 Object.assign(state,{phase:'mission',lastVote:vote,events:[vote]});
 paint();
 assert.ok(text.some(item=>item.t==='队伍通过'));
 t.mock.timers.tick(2999);
 paint();
 assert.ok(text.some(item=>item.t==='队伍通过'));
 t.mock.timers.tick(1);
 paint();
 assert.ok(!text.some(item=>item.t==='队伍通过'));
 const next={...vote,id:4,approved:false};
 Object.assign(state,{phase:'team',lastVote:next,events:[vote,next]});
 paint();
 hits.find(item=>item.x===0&&item.y===0).fn();
 paint();
 assert.ok(!text.some(item=>item.t==='队伍未通过'));
});

test('mission result shows anonymous counts and final result stays open',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const state=structuredClone(r);state.phase='missionResult';state.round=1;state.events=[];state.lastVote=null;state.lastMission={round:1,success:false,fails:1,total:3};state.resultUntil=Date.now()+3000;
 const localUI={};const view={...v,state,ui:localUI};
 text.length=0;renderLive(view);
 assert.ok(text.some(item=>item.t==='2 张赞成  ·  1 张反对'));
 assert.ok(!text.some(item=>/^好人 .*坏人$/.test(item.t)));
 state.phase='ended';state.winner='evil';state.reason='刺杀梅林';
 renderLive(view);t.mock.timers.tick(10000);renderLive(view);
 assert.equal(localUI.dismissed,false);
 assert.equal(localUI.closeTimer,null);
});

