const {matchHistory}=require('./match-history');
const {avatars}=require('./avatars');
const {fontFamily}=require('./typography');
const {getRoleImage,prefetchRoomArt}=require('./role-images');
const {timing}=require('./motion');
// Canvas adaptation of the supplied Figma Make layout and design tokens.
const C={bg:'#f8f7f2',ink:'#17211d',green:'#1f5544',muted:'#59695f',line:'#deddd5',gold:'#9a8956',white:'#faf9f5'};
function render(v){
 const {ctx:c,w,h,screen:s,game:g,names,selected,choice,go,act,hit:rawHit}=v;
 const tablet=w>=600;
 const gameScreen=['game','identity','vote','voteResult','mission','missionResult','assassinate','result'].includes(s);
 const desktop=s==='lobby'||gameScreen?getRoleImage(tablet?'desktop-tablet':'desktop',()=>act('imageLoaded')):null;
 const top=v.safe||0, reduced=v.motion?.reduced;let bottom=h-24,bodyActive=false,overlayTransform=null;
 const pageProgress=v.motion?.enter('page',gameScreen?'game':s,timing.page,false)??1;
 const phase=gameScreen&&s!=='game'?s:null;
 const phaseMotion=presence('phase',phase,phase==='identity'?timing.identity:timing.dialog);
 const phaseShade=presence('phase-shade',phase?'phase-shade':null,timing.dialog);
 const cardProgress=v.motion?.enter('identity-side',s==='identity'?String(v.revealed):null,timing.identity)??1;
 const bodyScreens=['create','settings','history','rules'];
 const roomForm=s==='create', footerHeight=roomForm?98:84;
 const bodyTop=top+(roomForm?72:60), bodyBottom=['history','rules'].includes(s)?h:h-footerHeight;
 function hit(x,y,bw,bh,fn){
  if(bodyActive){y-=v.scroll||0;const clipped=Math.max(bodyTop,y);bh=Math.min(bodyBottom,y+bh)-clipped;y=clipped;}
  if(bw<=0||bh<=0)return;
  if(overlayTransform){
   const {ox,oy,sx,sy,dy,active}=overlayTransform;
   if(!active)return;
   x=ox+(x-ox)*sx;y=oy+(y-oy)*sy+dy;bw*=sx;bh*=sy;
  }
  rawHit(x,y,bw,bh,fn);
 }
 function presence(slot,key,duration){
  return v.motion?v.motion.presence(slot,key,duration):key==null?null:{key,progress:1,active:true};
 }
 function drawPageTransition(){
  if(pageProgress===1)return;
  c.fillStyle=`rgba(248,247,242,${.70*(1-pageProgress)})`;c.fillRect(0,0,w,h);
 }
 function shade(progress,opacity,height=h){
  c.fillStyle=`rgba(14,25,20,${opacity*progress})`;c.fillRect(0,0,w,height);
 }
 function beginOverlay({progress,active},ox,oy,kind='dialog'){
  const distance=reduced?0:1-progress;
  const sx=1-distance*(kind==='identity'?.10:kind==='drawer'?0:.04);
  const sy=1-distance*(kind==='dialog'?.04:0),dy=kind==='drawer'?24*distance:0;
  overlayTransform={ox,oy,sx,sy,dy,active};
  c.save();c.globalAlpha=progress;
  c.translate(ox,oy+dy);c.scale(sx,sy);c.translate(-ox,-oy);
 }
 function endOverlay(){c.restore();overlayTransform=null;}
 function dismissOutside(x,y,bw,bh,fn){
  const {ox,oy,sx,sy,dy,active}=overlayTransform;
  if(!active)return;
  const left=Math.max(0,ox+(x-ox)*sx),right=Math.min(w,left+bw*sx);
  const upper=Math.max(0,oy+(y-oy)*sy+dy),lower=Math.min(h,upper+bh*sy);
  if(upper>0)rawHit(0,0,w,upper,fn);
  if(lower<h)rawHit(0,lower,w,h-lower,fn);
  if(left>0)rawHit(0,upper,left,lower-upper,fn);
  if(right<w)rawHit(right,upper,w-right,lower-upper,fn);
 }
 function beginBody(){if(bodyScreens.includes(s)){c.save();c.beginPath();c.rect(0,bodyTop,w,bodyBottom-bodyTop);c.clip();c.translate(0,-(v.scroll||0));bodyActive=true;}}
 function endBody(){if(bodyActive){c.restore();bodyActive=false;}}

 function box(x,y,w,h,r=14,fill='#fff',stroke){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}}
 function setFont(size,bold=false){c.font=`${bold?'600 ':''}${Math.max(14,size+1)}px ${fontFamily()}`;}
 function txt(t,x,y,size=14,color=C.ink,align='left',bold=false,serif=false){if(/[\u4e00-\u9fff]/.test(String(t)))serif=false;if(['#919893','#87908a','#9ba19d','#929995','#a1a7a3','#89918c','#7d8680','#7b847e','#8b938e','#8a928d'].includes(color))color=C.muted;c.fillStyle=color;setFont(size,bold);c.textAlign=align;c.fillText(String(t),x,y);c.textAlign='left';}
 function shortName(t){return String(t).length>6?String(t).slice(0,5)+'…':String(t);}
 function paragraph(value,x,y,maxWidth,size=13,color=C.muted,lineHeight=19){const rows=[];let row='';setFont(size);for(const char of String(value)){if(c.measureText(row+char).width>maxWidth&&row){rows.push(row);row=char;}else row+=char;}if(row)rows.push(row);rows.forEach((line,i)=>txt(line,x,y+i*lineHeight,size,color));return rows.length*lineHeight;}
 function fitName(value,maxWidth,size,bold=false){
  setFont(size,bold);
  if(c.measureText(value).width<=maxWidth)return value;
  const chars=Array.from(value);
  while(chars.length&&c.measureText(chars.join('')+'…').width>maxWidth)chars.pop();
  return chars.join('')+'…';
 }
 function center(t,y,size=14,color=C.ink,bold=false,serif=false){txt(t,w/2,y,size,color,'center',bold,serif);}
 function circle(x,y,r,fill,stroke){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.stroke();}}
 function portrait(seat,x,y,r,color=C.green,size=11){
  const avatar=v.live?.players[seat]?.avatar;
  const image=avatar==null?null:getRoleImage('avatar:'+avatar,()=>act('imageLoaded'));
  if(image){
   c.save();c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.clip();
   c.drawImage(image,x-r,y-r,2*r,2*r);c.restore();
  }else txt(names[seat].slice(0,1),x,y+5,size,color,'center',true);
 }
 function seatBadge(seat,x,y,radius=9){
  circle(x,y,radius,'#f8f7f2','#d1d9d3');
  txt(seat+1,x,y+3,9,C.green,'center',true);
 }
 function assassinateButton(label,fn){const bw=84,x=w-bw-16,y=h-138;box(x,y,bw,38,10,'#963e3a');txt(label,x+bw/2,y+24,14,'#fff','center',true);hit(x,y,bw,38,fn);}
 function btn(t,x,y,bw,bh,fn,primary=true,enabled=true){c.save();if(!enabled)c.globalAlpha*=.38;if(primary&&enabled){c.shadowColor='rgba(31,85,68,.18)';c.shadowBlur=12;c.shadowOffsetY=4;}box(x,y,bw,bh,roomForm?16:14,primary?C.green:'#fff',primary?null:'#d4d6d0');c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;txt(t,x+bw/2,y+bh/2+(roomForm?8:6),roomForm?21:16,primary?'#fff':C.ink,'center',true);c.restore();if(enabled)hit(x,y,bw,bh,fn);}
 function link(t,x,y,fn,color=C.green){txt(t,x,y,14,color);hit(x-8,y-20,Math.max(40,t.length*14+16),32,fn);}
 function header(title,back='home'){
  if(roomForm){center(title,top+44,23,C.ink,true);txt('←',36,top+44,23,C.green,'center');hit(12,top+13,48,48,()=>go(back));}
  else{center(title,top+37,19,C.ink,true);link('←',24,top+37,()=>go(back));}
  box(0,bodyTop-1,w,1,0,C.line);beginBody();
 }
 function footer(t,fn,enabled=true){endBody();box(0,h-footerHeight,w,footerHeight,0,C.bg);const inset=roomForm?16:20;btn(t,inset,h-footerHeight+14,w-2*inset,roomForm?64:52,fn,true,enabled);}
 function panel(x,y,bw,bh){box(x,y,bw,bh,18,'#faf7ee','#d6c49a');box(x+bw/2-18,y+14,36,2,1,'#b69b60');}
 function popupButton(t,y,fn,enabled=true){btn(t,40,y,w-80,48,fn,true,enabled);}
 function teamAvatars(team,y,availableWidth,onBoard=false,submissionBySeat){
  if(!team.length)return;
  const columns=onBoard?Math.max(1,Math.floor(availableWidth/30)):team.length;
  const rows=Math.ceil(team.length/columns);
  const step=Math.min(onBoard?44:62,availableWidth/Math.min(columns,team.length));
  const radius=Math.min(onBoard?19:23,step/2-1),nameSize=onBoard?8:14;
  team.forEach((seat,index)=>{
   const row=Math.floor(index/columns),count=Math.min(columns,team.length-row*columns);
   const x=w/2+(index%columns-(count-1)/2)*step,cy=y+(row-(rows-1)/2)*52;
   circle(x,cy,radius,onBoard?C.green:'#e3eae1',onBoard?null:'#cbd6c9');
   portrait(seat,x,cy,radius-2,onBoard?'#fff':C.green);
   seatBadge(seat,x-radius*.7,cy-radius*.7);
   txt(fitName(shortName(names[seat]),step-3,nameSize),x,cy+(onBoard?32:38),nameSize,C.ink,'center');
   const submitted=submissionBySeat?.get(seat);
   if(typeof submitted==='boolean')txt(submitted?'已投':'未投',x,cy+51,11,submitted?C.green:C.muted,'center',true);
  });
 }
 function waiting(y,label,done,total){circle(w/2,y+20,24,'#deebe3');center('✓',y+28,20,'#2b7055');center(label,y+76,12);box(w/2-80,y+98,160,4,2,'#dfe2de');box(w/2-80,y+98,160*Math.min(1,done/Math.max(1,total)),4,2,C.green);center(done+' / '+total+' 已提交',y+124,9,'#878f8a');}
 const modes=['基础','经典','自定义'];
 function segments(y){box(20,y,w-40,44,12,'#e8eae5');const bw=(w-46)/3;modes.forEach((m,i)=>{const x=23+i*bw;if(g.mode===m)box(x,y+3,bw,38,9,'#fff');txt(m,x+bw/2,y+28,13,g.mode===m?C.green:'#6f7772','center',true);hit(x,y+3,bw,38,()=>act('mode',m));});}
 function switchRow(t,desc,y,on,fn){box(20,y,w-40,82,15,'#fff','#e1e4dd');txt(t,36,y+30,16,C.ink,'left',true);paragraph(desc,36,y+55,w-150,12,C.muted,17);box(w-84,y+27,48,28,14,on?C.green:'#cbd0c9');circle(w-84+(on?34:14),y+41,11,'#fff');hit(w-94,y,74,78,fn);}
 function table(interactive=false,lobby=false){const ty=top+(lobby?124:177),th=tablet?(lobby?h-top-280:h-top-440):(lobby?Math.min(500,h-top-225):Math.min(380,h-top-340));const boardHeight=tablet?Math.min(lobby?480:420,th*.9):(lobby?320:245),boardY=ty+(th-boardHeight)/2;const tw=tablet?Math.min(w*.44,boardHeight*.82):w-2*(lobby?105:103),tx=(w-tw)/2;const desk=getRoleImage('notice_board',()=>act('imageLoaded'));if(desk)c.drawImage(desk,tx,boardY,tw,boardHeight);else{box(tx,boardY,tw,boardHeight,Math.min(70,tw/2),'#e8eee8','#dce1dc');box(tx+5,boardY+5,tw-10,boardHeight-10,Math.min(65,(tw-10)/2),'#edf1eb');}
 const displayTeam=s==='game'?selected:g.team;
 const leftCount=Math.ceil(g.count/2),compact=g.count>7;
 for(let i=0;i<g.count;i++){
  const onLeft=i<leftCount,x=onLeft?(tablet?w*.15:53):w-(tablet?w*.15:53);
  const sideCount=onLeft?leftCount:g.count-leftCount,rowIndex=onLeft?i:i-leftCount;
  const yy=ty+(rowIndex+.5)*th/sideCount,radius=tablet?Math.min(46,th/sideCount*.45):(compact?21:27);
  const member=lobby&&v.live?v.live.players[i]:null;
  const vacant=lobby&&v.live&&!member,sel=!lobby&&displayTeam.includes(i)&&!(v.live?.phase==='team'&&v.live.seat!==g.captain);
  const ready=lobby&&(member?member.online&&member.ready:!v.live&&i>0);
  const fill=vacant?'#f8f7f2':sel?C.green:ready?'#dcebe1':'#dfe8e2';
  if(ready){c.save();c.lineWidth=2;circle(x,yy-14,radius,fill,C.green);c.restore();}
  else circle(x,yy-14,radius,fill,'#d1d9d3');
  if(!lobby&&i===g.captain){
   circle(x,yy-14,tablet?radius+5:compact?26:32,'rgba(0,0,0,0)','#b6974a');
   box(x-24,tablet?yy-14-radius-22:yy-55,48,17,8,'#b6974a');
   txt('队长',x,tablet?yy-14-radius-10:yy-43,9,'#fff','center',true);
  }
  if(vacant)txt('＋',x,yy-9,15,'#315947','center',true);
  else portrait(i,x,yy-14,radius-2,sel?'#fff':'#315947',15);
  if(lobby&&v.live&&i===v.live.seat)hit(x-radius,yy-14-radius,radius*2,radius*2,()=>act('avatarPicker'));
  txt(vacant?'邀请玩家':tablet?fitName(shortName(names[i]),Math.max(54,(w-tw)/2-w*.15-radius-24),14):shortName(names[i]),tablet?x+(onLeft?radius+16:-radius-16):x,tablet?yy-12:yy+(compact?17:30),tablet?14:11,C.ink,tablet?(onLeft?'left':'right'):'center',true);
  let status;
  if(lobby){
   if(vacant)status='空位';
   else if(member&&!member.online)status='离线';
   else if(member?.host||!v.live&&i===0)status=ready?'房主 · 已准备':'房主';
   else status=ready?'已准备':'未准备';
  }else if(v.live?.phase==='ended'&&v.live.revealedRoles){
   status=v.live.revealedRoles.find(p=>p.seat===i)?.role||'';
  }else status=sel?'已选择':interactive?'点击选择':'任务玩家';
  txt(status,tablet?x+(onLeft?radius+16:-radius-16):x,tablet?yy+10:yy+(compact?31:45),tablet?11:8,sel||ready?C.green:C.muted,tablet?(onLeft?'left':'right'):'center',ready);
  if(lobby&&v.live?.host&&member&&i!==v.live.seat){const ky=yy+(tablet?35:compact?47:61);txt('移出',x,ky,11,'#963e3a','center');hit(x-24,ky-13,48,24,()=>act('kick',member.memberKey));}
  if(vacant)hit(x-38,yy-43,76,Math.min(94,th/sideCount),()=>act('drawer','invite'));
  else seatBadge(i,tablet?x-radius*.74:x-23,tablet?yy-14-radius*.74:yy-35);
  if(sel||ready){
   circle(tablet?x+radius*.74:x+23,tablet?yy-14-radius*.74:yy-35,9,ready?C.green:'#c6a95c');
   txt('✓',tablet?x+radius*.74:x+23,tablet?yy-11-radius*.74:yy-32,9,'#fff','center');
  }
  if(interactive)hit(tablet?x-radius-6:x-38,tablet?yy-14-radius-6:yy-43,tablet?radius*2+12:76,tablet?radius*2+12:Math.min(94,th/sideCount),()=>act('team',i));
 }
 center(lobby?'房间规则':'当前队伍',ty+th/2-65,9,C.gold,true);if(lobby)center(g.mode+'模式',ty+th/2-34,18,C.ink,true,true);
 if(lobby){center(`${g.count} 人`,ty+th/2+3,12);center(g.showVotes?'公开投票':'隐藏投票',ty+th/2+35,11);center(g.rejectMode==='five'?'5 次否决':`${g.limit} 次免投`,ty+th/2+66,11);link('查看规则',w/2-26,ty+th/2+104,()=>act('drawer','rules'));}
 else{if(displayTeam.length)teamAvatars(displayTeam,ty+th/2-10,tw-12,true);else{center('点击两侧头像',ty+th/2-12,9,'#859089');center('选择任务队员',ty+th/2+6,9,'#859089');}center(displayTeam.length+' / '+g.teamSize(),ty+th/2+72,11,C.green,true);}
 }
 function gameBase(){box(0,0,w,top+76,0,desktop?'rgba(13,45,33,.25)':'#183e33');txt(`第 ${g.round+1} 轮任务`,20,top+28,10,'#c4d3ca');txt(({identity:'确认身份',vote:'等待投票',voteResult:'投票结束',mission:'执行任务',missionResult:'任务结算',assassinate:'刺客行动',result:'游戏结束'})[s]||'队长组队',20,top+55,20,'#fff','left',true);txt(`${g.good} 好人  :  ${g.evil} 坏人`,w-24,top+48,16,'#fff','right');center(`本轮任务需要 ${g.teamSize()} 名队员`,top+123,16,tablet?'#f7f1df':C.green,true);box(w/2-69,top+151,138,23,11,'#f3e7e5');center('失败条件  '+g.failThreshold()+' 张失败票',top+166,9,'#884842');table(s==='game'&&(!v.live||v.live.phase==='team'&&v.live.seat===v.live.captain));
 const dock=h-80;
 const sizes={5:[2,3,2,3,3],6:[2,3,4,3,4],7:[2,3,3,4,4],8:[3,4,4,5,5],9:[3,4,4,5,5],10:[3,4,4,5,5]};
 for(let i=0;i<5;i++){const x=(i+.5)*w/5,done=v.live&&v.live.events.find(e=>e.type==='mission'&&e.round===i);const fill=done?(done.success?'#1f5544':'#984b45'):i===g.round?C.green:'#e1e5de';circle(x,dock+25,16,fill);txt(sizes[g.count][i],x,dock+30,15,done||i===g.round?'#fff':'#43534a','center',true);txt(done?(done.success?'✓ 成功':'× 失败'):`任务 ${i+1}`,x,dock+58,13,done?(done.success?C.green:'#984b45'):C.muted,'center',!!done);if(g.count>=7&&i===3){box(x+7,dock+1,28,18,7,'#fff1dc','#d8b87d');txt('2败',x+21,dock+14,12,'#845921','center',true);}}

 if(s==='game'){txt('连续否决',w/2-95,h-270,9,'#7b857f');const limit=g.rejectMode==='five'?5:g.limit;for(let i=0;i<limit;i++)circle(w/2-12+i*10,h-274,3,i<g.rejects?'#a7554f':'#d5d9d5');txt(g.rejects+' / '+limit,w/2+55,h-270,9,'#8e4a45');if(v.resultDismissed){btn('查看结果',w/2-Math.min(190,w-160)/2,h-198,Math.min(190,w-160),48,()=>act('reopenResult'));}else btn(v.live&&v.live.phase==='assassinate'?'等待刺客行动':v.live&&v.live.seat!==v.live.captain?'等待队长组队':g.skip?'免投票执行':'确认队伍',w/2-Math.min(190,w-160)/2,h-198,Math.min(190,w-160),48,()=>act('submitTeam'),true,selected.length===g.teamSize()&&(!v.live||v.live.phase==='team'&&v.live.seat===v.live.captain));link('记录',w/2-48,h-106,()=>act('drawer','history'));link('规则',w/2+12,h-106,()=>act('drawer','rules'));const miniCover=getRoleImage('weicover',()=>act('imageLoaded'));if(miniCover){c.save();box(8,h-184,60,90,7,'#fff');c.clip();c.drawImage(miniCover,8,h-184,60,90);c.restore();}else{box(8,h-184,60,90,8,'#173e32','#baa261');txt('A',38,h-142,18,'#d8c17e','center',false,true);}box(8,h-114,60,20,0,'rgba(23,62,50,.90)');txt('身份',38,h-99,13,'#fff','center',true);hit(8,h-184,60,90,()=>act('identity')); if(!v.live&&g.anytime)assassinateButton('刺杀演示',()=>go('assassinate'));}}
 c.fillStyle=C.bg;c.fillRect(0,0,w,h);if(desktop){const scale=Math.max(w/desktop.width,h/desktop.height),dw=desktop.width*scale,dh=desktop.height*scale;c.drawImage(desktop,(w-dw)/2,0,dw,dh);}
 if(s==='home'){
 c.fillStyle=C.bg;c.fillRect(0,0,w,h);const hero=getRoleImage(tablet?'homepage-tablet':'homepage',()=>act('imageLoaded')),ay=h-278,heroH=ay+12;
 if(hero){c.save();const scale=Math.max(w/hero.width,h/hero.height),hw=hero.width*scale,hh=hero.height*scale;c.drawImage(hero,(w-hw)/2,(h-hh)/2,hw,hh);c.restore();prefetchRoomArt();}
 const fade=c.createLinearGradient(0,h*.52,0,h);fade.addColorStop(0,'rgba(248,247,242,0)');fade.addColorStop(.6,'rgba(248,247,242,.65)');fade.addColorStop(1,'rgba(248,247,242,.88)');c.fillStyle=fade;c.fillRect(0,h*.52,w,h*.48);
 center('线下发牌器',heroH-68,30,C.ink,true);btn('创建房间',tablet?(w-440)/2:24,ay,tablet?440:w-48,56,()=>go('create'));btn('加入房间',tablet?(w-440)/2:24,ay+68,tablet?440:w-48,56,()=>go('join'),false);
 if(v.hasRecentRoom){box(24,ay+138,w-48,52,12,'#eef1e9','#d9ded8');txt('返回刚才房间',38,ay+170,16,C.ink,'left',true);txt('›',w-42,ay+173,23,C.muted);hit(24,ay+138,w-48,52,()=>act('resumeRoom'));}else center('愿你们玩得开心',ay+170,16,C.muted);
 link('玩法说明',w/2-78,h-27,()=>act('drawer','basics'));link('联机设置',w/2+18,h-27,()=>act('server'));
 }

 else if(s==='create'){
  header(v.editingSettings?'房间设置':'创建房间',v.editingSettings?'lobby':'home');
  const inset=16, formWidth=w-2*inset, countGap=6, modeGap=8;
  let y=bodyTop+45;
  txt('游戏人数',inset,y,19,C.ink,'left',true);
  txt(`${g.count} 人`,w-inset,y,16,C.muted,'right');
  const countWidth=(formWidth-5*countGap)/6, countHeight=56;
  for(let n=5;n<=10;n++){
   const x=inset+(n-5)*(countWidth+countGap), active=g.count===n;
   const disabled=v.live&&n<v.live.players.length;
   box(x,y+18,countWidth,countHeight,12,active?C.green:'#fff',active?C.green:'#d9dcd6');
   txt(n,x+countWidth/2,y+53,18,disabled?'#a8b1a7':active?'#fff':'#66716a','center',true);
   if(!disabled)hit(x,y+18,countWidth,countHeight,()=>act('count',n));
  }

  y+=114;
  txt('角色模式',inset,y,19,C.ink,'left',true);
  const modeWidth=(formWidth-2*modeGap)/3, modeHeight=100;
  modes.forEach((mode,i)=>{
   const x=inset+i*(modeWidth+modeGap), active=g.mode===mode;
   box(x,y+18,modeWidth,modeHeight,15,'#fff',active?C.green:'#d9dcd6');
   txt(mode,x+modeWidth/2,y+58,19,active?C.green:C.ink,'center',true);
   txt(['快速入门','推荐玩法','自由配置'][i],x+modeWidth/2,y+86,15,C.muted,'center');
   hit(x,y+18,modeWidth,modeHeight,()=>act('mode',mode));
  });

  y+=140;
  const rowHeight=86;
  box(inset,y,formWidth,2*rowHeight,16,'#fff','#e0e1dc');
  box(inset,y+rowHeight,formWidth,1,0,'#ecece8');
  [
   ['规则设置',`${g.showVotes?'公开':'隐藏'}投票 · ${g.rejectMode==='five'?'5 次否决':g.limit+' 次免投'}`,'settings'],
   ['角色配置',`${g.mode}模式 · ${g.count} 个角色`,'roles']
  ].forEach(([title,summary,route],i)=>{
   const rowY=y+i*rowHeight;
   txt(title,inset+16,rowY+32,16,C.muted);
   txt(summary,inset+16,rowY+61,18,C.ink,'left',true);
   txt('›',w-inset-22,rowY+53,26,C.muted);
   hit(inset,rowY,formWidth,rowHeight,()=>go(route));
  });

  const noteY=y+2*rowHeight+18, noteHeight=54;
  box(inset,noteY,formWidth,noteHeight,12,'#edf1eb');
  txt(v.editingSettings?'修改设置后，全员需要重新准备':'等待大厅内房主可继续修改设置',inset+12,noteY+33,16,C.muted);
  footer(v.editingSettings?'保存房间设置':'创建房间',()=>v.editingSettings?act('saveRoomSettings'):go('lobby'));
  bottom=h+Math.max(0,noteY+noteHeight+12-bodyBottom);
 }
 else if(s==='settings'){
 header('规则设置','create');switchRow('公开投票明细','展示每位玩家的赞成或反对选择',top+82,g.showVotes,()=>act('showVotes'));txt('组队否决规则',20,top+212,15,C.ink,'left',true);const y=top+225;box(20,y,w-40,151,15,'#fff','#e0e1dc');box(20,y+75,w-40,1,0,'#ecece8');[['five','5 次否决，坏人获胜','采用标准连续否决规则'],['skip','下一队免投票执行','达到指定次数后触发']].forEach(([key,t,d],i)=>{circle(48,y+i*75+37,10,'#fff',g.rejectMode===key?C.green:'#b5bbb7');if(g.rejectMode===key){circle(48,y+i*75+37,10,C.green);circle(48,y+i*75+37,4,'#fff');}txt(t,71,y+i*75+30,14,C.ink,'left',true);txt(d,71,y+i*75+52,11,'#7d8680');hit(20,y+i*75,w-40,75,()=>act('rejectMode',key));});let next=top+376;if(g.rejectMode==='skip'){box(20,next+10,w-40,54,13,'#eef2ee');txt('连续否决次数',36,next+42,13);link('−',w-118,next+42,()=>act('limit',-1));txt(g.limit,w-76,next+42,16);link('＋',w-48,next+42,()=>act('limit',1));next+=88;}switchRow('允许随时刺杀','刺杀完成后，本局立即结束',next,g.anytime,()=>act('anytime'));footer('保存设置',()=>go('create'));bottom=h+Math.max(0,next+82-(h-100));}
 else if(s==='roles'){
 header('角色配置','create');txt(g.count+' 人',w-24,top+32,12,C.muted,'right');segments(top+82);txt('已配置角色',20,top+165,13);txt(g.roles().length+' / '+g.count,w-20,top+165,13,C.ink,'right',true);box(20,top+176,w-40,4,2,C.green);
 const counts={};g.roles().forEach(r=>counts[r]=(counts[r]||0)+1);const order=['梅林','派西维尔','忠臣','刺客','莫甘娜','莫德雷德','奥伯伦','爪牙'];const roles=g.mode==='自定义'?g.roles().map((r,i)=>[r,1,i]):Object.entries(counts).sort((a,b)=>order.indexOf(a[0])-order.indexOf(b[0]));
 const desc={'梅林':'知晓邪恶阵营，但需隐藏身份','派西维尔':'知道梅林可能是谁','忠臣':'无特殊能力','刺客':'终局可刺杀梅林','莫甘娜':'会被派西维尔误认为梅林','莫德雷德':'梅林无法看见的邪恶角色','奥伯伦':'不与其他坏人互相辨认','爪牙':'邪恶阵营成员'};
 c.save();c.beginPath();c.rect(0,top+200,w,h-top-290);c.clip();roles.forEach(([role,n,i],index)=>{const y=top+204+index*74-(v.scroll||0),evil=['刺客','莫甘娜','爪牙','奥伯伦','莫德雷德'].includes(role);circle(24,y+26,4,evil?'#9b4842':'#4d806c');txt(role,42,y+32,15,C.ink,'left',true);const badgeX=42+role.length*15+8;box(badgeX,y+16,34,18,9,evil?'#f3e7e5':'#eaf1ec');txt(evil?'坏人':'好人',badgeX+17,y+29,10,evil?'#99514b':'#56806e','center');txt(desc[role]||'角色说明',42,y+55,11,'#7b847e');txt('×'+n,w-22,y+32,13,'#6e7872','right');box(20,y+73,w-40,1,0,'#e4e5e0');if(g.mode==='自定义'&&y>=top+200&&y+74<=h-84)hit(20,y,w-40,74,()=>act('role',i));});c.restore();footer('保存配置',()=>act('saveRoles'));bottom=h+Math.max(0,top+204+roles.length*74-(h-96));
 }
 else if(s==='lobby'){box(0,0,w,top+72,0,desktop?'rgba(13,45,33,.25)':'#183e33');center('房间号',top+20,13,'#dce8df');center(v.live?v.live.code:'8264',top+47,23,'#fff',true);txt('离开',36,top+42,16,'#f1e8d3','center');c.save();c.strokeStyle='#d7c28c';c.lineWidth=.8;c.beginPath();c.moveTo(20,top+50);c.lineTo(52,top+50);c.stroke();c.restore();hit(12,top+12,48,48,()=>go('home'));btn('邀请好友',w-94,top+19,74,34,()=>act('drawer','invite')); txt('● 等待玩家准备',20,top+92,16,'#b23f3a','left',true);txt(v.live?`${v.live.players.filter(p=>p.ready).length} / ${g.count} 已准备`:`演示：${g.count} / ${g.count} 已准备`,w-18,top+92,16,tablet?'#f7f1df':C.green,'right',true);table(false,true);if(v.live&&v.live.host)link('房间设置',w/2-30,h-126,()=>act('editSettings'));center(v.live?`当前 ${v.live.players.length} / ${g.count} 位玩家在房间`:`本地演示 · ${g.count} 位模拟玩家`,h-172,10,C.muted);if(v.live){const me=v.live.players[v.live.seat];if(v.live.host){btn(me.ready?'取消准备':'准备',20,h-70,(w-50)*.38,52,()=>act('ready'),false);btn('开始游戏',30+(w-50)*.38,h-70,(w-50)*.62,52,()=>act('start'),true,v.live.players.length===g.count&&v.live.players.every(p=>p.ready));}else btn(me.ready?'取消准备':'准备',20,h-70,w-40,52,()=>act('ready'));}else{btn('修改设置',20,h-70,(w-50)*.38,52,()=>go('create'),false);btn('开始游戏',30+(w-50)*.38,h-70,(w-50)*.62,52,()=>act('start'));}}
 else if(gameScreen){
 gameBase();drawPageTransition();
 if(phaseShade)shade(phaseShade.progress,.60);
 if(phaseMotion?.active){
 v.clearHits();const ph=Math.min(h-top-40,s==='assassinate'?Math.min(210+g.count*72,h-top-40):s==='identity'?440:s==='mission'?360:s==='result'?350+Math.ceil(g.count/2)*48:s==='missionResult'?320:s==='voteResult'?(g.showVotes?164+g.count*28:230):s==='vote'?(v.live&&v.live.players.some(p=>typeof p.voted==='boolean')?390+Math.ceil(g.count/2)*22:360):393);const px=['vote','mission'].includes(s)?Math.max(20,(w-326)/2):20,py=Math.max(top+20,(h-ph)/2),pw=w-2*px;if(s==='identity')beginOverlay({...phaseMotion,progress:Math.min(phaseMotion.progress,cardProgress)},w/2,h/2,'identity');
 else beginOverlay(phaseMotion,w/2,py+ph/2);
 if(v.live&&['voteResult','missionResult','result'].includes(s))dismissOutside(px,py,pw,ph,()=>act('dismissResult'));
 if(s!=='identity')panel(px,py,pw,ph);let y=py+34;
 if(s==='identity'){
 const cardArt=v.revealed?getRoleImage(g.assigned[0],()=>act('imageLoaded')):null;const cw=Math.min(290,w-54),cx=(w-cw)/2,cy=(h-447)/2;
 const identityGradient=c.createLinearGradient(cx,cy,cx+cw,cy+420);identityGradient.addColorStop(0,'#214f40');identityGradient.addColorStop(1,'#102e26');if(!cardArt&&(v.revealed||!getRoleImage('cover',()=>act('imageLoaded'))))box(cx,cy,cw,420,22,identityGradient,'#b8aa7c');
 if(!v.revealed){const back=getRoleImage('cover',()=>act('imageLoaded'));if(back){const backW=Math.min(290,w-40,(h-top-100)/1.5),backH=backW*1.5,bx=(w-backW)/2,by=(h-backH-48)/2;c.save();box(bx,by,backW,backH,18,'#fff');c.clip();c.drawImage(back,bx,by,backW,backH);c.restore();center('点击卡牌查看身份',by+backH+30,16,'#fff',true);hit(bx,by,backW,backH,()=>act('reveal'));}else{circle(w/2,cy+148,48,'#214f40','#d5bc78');center('A',cy+162,42,'#d9c17f',false,true);center('点击查看身份',cy+246,22,'#fff',true,true);hit(cx,cy,cw,420,()=>act('reveal'));}}
 else if(cardArt){
  const artW=Math.min(290,w-40,(h-top-190)/1.5),artH=artW*1.5,artX=(w-artW)/2,stackH=artH+148,artY=Math.max(top+10,(h-stackH)/2);
  c.save();box(artX,artY,artW,artH,18,'#fff');c.clip();c.drawImage(cardArt,artX,artY,artW,artH);c.restore();
  const known=v.live?v.live.me.visible.map(p=>names[p.seat]+(p.kind==='merlinCandidate'?'（候选）':'')).join('、'):'';
  const infoY=artY+artH+12;box(artX,infoY,artW,58,12,'#faf9f5');paragraph(known?'你所知的信息：'+known:'仅本人查看 · 请保密',artX+14,infoY+23,artW-28,13,C.ink,18);
  const buttonY=infoY+70,waiting=v.live&&v.live.phase==='identity'&&v.live.me.seen;btn(waiting?'等待其他玩家':v.live&&v.live.phase==='identity'?'确认身份':'收起身份牌',artX,buttonY,artW-(v.live&&v.canKill?76:0),48,()=>act('hide'),true,!waiting);
  if(v.live&&v.canKill){const bx=artX+artW-64;box(bx,buttonY,64,48,12,'#963e3a');txt('刺杀',bx+32,buttonY+30,16,'#fff','center',true);hit(bx,buttonY,64,48,()=>act('assassinateDemo'));}
  center('私人身份 · 请勿展示给他人',buttonY+73,13,'#f0f3ed');
 }

 else{center('你的身份',cy+39,9,'#d4bd7d');circle(w/2,cy+103,37,'#214f40','#baa261');center('A',cy+115,32,'#d8c17e',false,true);center(g.assigned[0]||'待发牌',cy+178,27,'#fff',true,true);const evil=['刺客','莫甘娜','爪牙','莫德雷德','奥伯伦'].includes(g.assigned[0]);center(evil?'邪恶阵营':'善良阵营',cy+203,10,'#d6c284');const advice={'梅林':'你知晓邪恶阵营，但需隐藏自己的身份','派西维尔':'你知晓梅林与莫甘娜候选，谨慎判断','刺客':'隐藏身份，在允许的时机找出梅林','忠臣':'观察队伍与投票，帮助好人完成任务','莫甘娜':'你会被派西维尔误认为梅林','莫德雷德':'梅林无法看见你的邪恶身份','奥伯伦':'你不与其他邪恶角色相认','爪牙':'隐藏身份，帮助邪恶阵营破坏任务'};paragraph(advice[g.assigned[0]]||'请隐藏自己的身份，与同伴完成任务',cx+24,cy+233,cw-48,13,'#d4dfd7',18);box(cx+24,cy+276,cw-48,74,10,'#143529');center('你所知的信息',cy+295,12,'#a4b6ab');const known=v.live?v.live.me.visible.map(p=>names[p.seat]+(p.kind==='merlinCandidate'?'（候选）':'')).join('、'):'角色可见关系尚未接入';paragraph(known||'没有额外可见信息',cx+34,cy+316,cw-68,13,'#f0c8c2',18);box(cx+1,cy+362,cw-2,57,20,'#284b3f');center(v.live&&v.live.phase==='identity'?(v.live.me.seen?'已确认，等待其他玩家':'确认身份'):'收起身份牌',cy+398,14,'#f8f3e7',true);if(!v.live||v.live.phase!=='identity'||!v.live.me.seen)hit(cx,cy+362,cw,58,()=>act('hide'));}
 if(!cardArt&&v.revealed&&v.live&&v.canKill){box(w/2-32,cy+427,64,38,10,'#963e3a');txt('刺杀',w/2,cy+451,16,'#fff','center',true);hit(w/2-32,cy+427,64,38,()=>act('assassinateDemo'));}
 if(!cardArt&&v.revealed&&!v.canKill)center('私人身份 · 请勿展示给他人',cy+447,9,'#e1e7e0');}

 if(s==='vote'){
 panel(px,py,pw,ph);
 center('组队投票',py+43,21,'#20382d',true);
 center(v.voteSubmitted?'你的选择已提交':'是否赞成这支队伍？',py+69,16,C.muted);
 teamAvatars(g.team.length?g.team:selected,py+105,pw-48);
 if(!v.voteSubmitted){
 ['赞成','反对'].forEach((t,i)=>{const gap=12,bw=(pw-44)/2,bx=px+16+i*(bw+gap),yy=py+159,active=choice===!i,color=i?'#944e45':C.green;
 box(bx,yy,bw,110,12,active?(i?'#f3e6df':'#e4eee2'):'#fffdf7',active?color:'#ddd8c9');
 circle(bx+bw/2,yy+30,20,active?color:(i?'#f2e8e1':'#e9eee3'));txt(i?'×':'✓',bx+bw/2,yy+38,24,active?'#fff':color,'center');
 txt(t,bx+bw/2,yy+83,20,color,'center',true);
 if(active){circle(bx+bw-15,yy+15,8,color);txt('✓',bx+bw-15,yy+19,12,'#fff','center');}
 hit(bx,yy,bw,110,()=>act('choice',!i));});
 btn('确认提交',px+16,py+ph-66,pw-32,50,()=>act('voteSubmit'),true,choice!==null);
 }else{
 circle(w/2,py+193,26,'#e4eee2');center('✓',py+203,27,C.green);
 center('等待其他玩家投票',py+243,18,'#20382d',true);
 const done=v.live?v.live.progress.votes:Math.min(3,g.count);center(done+' / '+g.count+' 已提交',py+271,16,C.muted);
 box(px+32,py+285,pw-64,5,2,'#e0e4d9');box(px+32,py+285,(pw-64)*done/g.count,5,2,C.green);
 btn(v.live?'等待投票完成':'查看投票结果',px+16,py+ph-66,pw-32,50,()=>act('voteFinish',true),true,!v.live);
 }
 if(v.live?.players.some(player=>typeof player.voted==='boolean')){
  const cell=(pw-40)/2;
  v.live.players.forEach((player,index)=>{
   const x=px+20+(index%2)*cell,y=py+311+Math.floor(index/2)*22;
   txt((player.seat+1)+' '+fitName(player.name,cell-57,11),x,y,11,C.ink);
   txt(player.voted?'已投':'未投',x+cell-8,y,11,player.voted?C.green:C.muted,'right',true);
  });
 }

 }
 if(s==='voteResult'){
 const color=g.lastApproved?C.green:'#944e45';circle(w/2,py+49,22,g.lastApproved?'#e4eee2':'#f3e6df');center(g.lastApproved?'✓':'×',py+57,24,color);
 center(g.lastApproved?'队伍通过':'队伍未通过',py+96,22,C.ink,true);
 const votes=g.lastVotes||[],yes=votes.filter(Boolean).length;center(v.live?(v.voteResult||v.live.lastVote).yes+' 票赞成 · '+(v.voteResult||v.live.lastVote).no+' 票反对':yes+' 票赞成 · '+(votes.length-yes)+' 票反对',py+123,16,C.muted);
 if(g.showVotes){names.slice(0,g.count).forEach((n,i)=>{const yy=py+151+i*28;txt(shortName(n),px+20,yy,15,C.ink);txt(votes.length?(votes[i]?'赞成':'反对'):'暂无票型',px+pw-20,yy,15,votes[i]?C.green:'#944e45','right',true);if(i<g.count-1)box(px+20,yy+8,pw-40,1,0,'#e6e0d1');});}
 else{box(px+16,py+145,pw-32,60,12,'#eeeade');center('本局已隐藏玩家的个人投票选择',py+180,14,C.muted);}
 }
 if(s==='mission'){
 center(v.live&&!v.ownMission?'等待任务执行':v.missionSubmitted?'任务已提交':'执行任务',py+43,21,C.ink,true);
 center('第 '+(g.round+1)+' 轮任务 · 匿名提交',py+69,16,C.muted);
 const submissions=v.live&&new Map(v.live.players.map(player=>[player.seat,player.missionSubmitted]));
 teamAvatars(g.team,py+(v.live?101:105),pw-48,false,submissions);
 if(!v.missionSubmitted){(v.live&&!v.canFail?['success']:['success','fail']).forEach((key,i)=>{const pair=!v.live||v.canFail,bw=pair?(pw-44)/2:pw-32,bx=px+16+(pair?i*(bw+12):0),yy=py+159,active=v.missionChoice===key,color=i?'#944e45':C.green;
 box(bx,yy,bw,110,12,active?(i?'#f3e6df':'#e4eee2'):'#fffdf7',active?color:'#ddd8c9');circle(bx+bw/2,yy+30,20,active?color:(i?'#f2e8e1':'#e9eee3'));txt(i?'×':'✓',bx+bw/2,yy+38,24,active?'#fff':color,'center');txt(i?'任务失败':'任务成功',bx+bw/2,yy+83,19,color,'center',true);if(active){circle(bx+bw-15,yy+15,8,color);txt('✓',bx+bw-15,yy+19,12,'#fff','center');}hit(bx,yy,bw,110,()=>act('missionChoice',key));});btn('确认提交',px+16,py+ph-66,pw-32,50,()=>act('missionSubmit'),true,v.missionChoice!==null);}
 else{circle(w/2,py+193,26,'#e4eee2');center('✓',py+203,27,C.green);center(v.live&&!v.ownMission?'你不在本轮任务队伍中':'等待其他任务队员',py+243,17,C.ink,true);const done=v.live?v.live.progress.missions:1;center(done+' / '+g.team.length+' 已提交',py+271,16,C.muted);btn('等待任务完成',px+16,py+ph-66,pw-32,50,()=>{},true,false);}
 }
 if(s==='missionResult'){const color=g.lastSuccess?C.green:'#944e45';circle(w/2,py+53,24,g.lastSuccess?'#e4eee2':'#f3e6df');center(g.lastSuccess?'✓':'×',py+62,26,color);center(g.lastSuccess?'任务成功':'任务失败',py+106,23,C.ink,true);center('第 '+(g.round+1)+' 轮任务',py+135,15,C.muted);box(px+16,py+158,pw-32,80,12,'#eeeade');const mission=v.live?.lastMission;const failCount=mission?.fails??0,total=mission?.total??g.team.length;center((total-failCount)+' 张赞成  ·  '+failCount+' 张反对',py+207,24,C.green,true);center('仅公开票数，投票人保持匿名',py+278,14,C.muted);}
 if(s==='result'){
 if(s==='result'&&v.live){
  circle(w/2,y+10,24,'rgba(0,0,0,0)','#b8aa7c');center('A',y+19,29,C.gold,false,true);center(g.winner==='good'?'好人阵营获胜':'坏人阵营获胜',y+62,25,C.ink,true);center(g.reason,y+89,13,C.muted);center('好人 '+g.good+'  :  '+g.evil+' 坏人',y+123,22,C.green,true);
  const roster=v.live.revealedRoles;if(Array.isArray(roster)){txt('本局身份公开',40,y+158,15,C.ink,'left',true);const cell=(w-88)/2;roster.forEach((p,index)=>{const x=40+(index%2)*(cell+8),yy=y+173+Math.floor(index/2)*48;box(x,yy,cell,43,9,'#edf1ed');txt(shortName(names[p.seat]),x+9,yy+17,13);txt(p.role,x+9,yy+35,14,['刺客','莫甘娜','爪牙','莫德雷德','奥伯伦'].includes(p.role)?'#984b45':C.green,'left',true);});}else center('当前服务尚未提供结算身份数据',y+195,13,C.muted);
  link('查看本局回顾 →',w/2-51,py+ph-91,()=>act('drawer','history'));const bw=(w-89)/2;btn('离开房间',40,py+ph-68,bw,48,()=>go('home'),false);btn(v.live.host?'返回房间':'等待房主返回',49+bw,py+ph-68,bw,48,()=>act('restart'),true,v.live.host);
 }else{
 const final=s==='result';circle(w/2,y+22,final?26:24,final?'rgba(0,0,0,0)':'#deebe3',final?'#b8aa7c':null);center(final?'A':g.lastSuccess?'✓':'×',y+30,final?31:23,final?C.gold:C.green,false,true);center(final?'游戏结束':'第 '+(g.round+1)+' 轮任务',y+69,9,C.gold);center(final?(g.winner==='good'?'好人阵营获胜':'坏人阵营获胜'):(g.lastSuccess?'任务成功':'任务失败'),y+104,final?26:23,C.ink,false,true);center(final?g.reason:(g.lastSuccess?'好人':'坏人')+'阵营取得 1 分',y+130,11,C.muted);
 txt('好人',w/2-65,y+151,14,C.muted,'center');txt('坏人',w/2+65,y+151,14,C.muted,'center');txt(g.good,w/2-55,y+193,43,C.ink,'center',false,true);center(':',y+186,24,'#a1a7a3');txt(g.evil,w/2+55,y+193,43,C.ink,'center',false,true);
 box(40,y+222,w-80,final?103:89,13,'#edf1ed');center(final?'结束原因':'本轮提交',y+245,10,C.muted);center(final?g.reason:(g.lastSuccess?g.team.length+' 张成功':'任务失败'),y+272,14,C.ink,true);center(final?(v.live?'本局已结束':'本地演示结算'):'未公开任何玩家的个人选择',y+295,10,C.muted);
 if(final){link('查看本局回顾 →',w/2-51,py+ph-92,()=>act('drawer','history'));const bw=(w-89)/2;btn('离开房间',40,py+ph-68,bw,48,()=>go('home'),false);btn(v.live&&!v.live.host?'等待房主返回':'返回房间',49+bw,py+ph-68,bw,48,()=>act('restart'),true,!v.live||v.live.host);}
 else{if(!v.live) popupButton('继续',py+ph-68,()=>act('missionContinue'));}
 }
 }
 if(s==='assassinate'){
 circle(w-49,py+29,16,'#e9ebe7');txt('×',w-49,py+35,18,'#69736d','center');hit(w-65,py+13,32,32,()=>act('closePopup'));
 center('刺客行动',y,9,C.gold,true);center('选择刺杀目标',y+32,23,C.ink,false,true);box(40,y+52,w-80,45,10,'#f4e9e7');center('刺杀提交后，本局将立即结束，且无法撤回。',y+80,10,'#866a67');
 const rowsTop=y+101,by=py+ph-68;
 const row=Math.min(72,(by-rowsTop-8)/g.count);
 names.slice(0,g.count).forEach((name,seat)=>{
  const yy=rowsTop+seat*row,cy=yy+row/2,radius=Math.min(28,row/2-5);
  const active=v.target===seat,own=v.live?.seat===seat;
  box(40,yy,w-80,row-1,0,active?'#f4e9e7':'#fff');
  circle(65,cy,radius,active?'#8f4540':'#dfe8e2');
  portrait(seat,65,cy,radius-2,active?'#fff':C.green);
  seatBadge(seat,110,cy);
  txt(fitName(name,w-(own?242:220),16,true),130,cy+5,16,C.ink,'left',true);
  if(active){circle(w-62,cy,10,'#8f4540');txt('✓',w-62,cy+4,11,'#fff','center');}
  if(own)txt('你自己',w-52,cy+4,10,C.muted,'right');
  else hit(40,yy,w-80,row-1,()=>act('target',seat));
 });
 box(40,by,w-80,48,13,v.target===null?'#c6aaa7':'#8f3b36');center('确认刺杀',by+30,14,'#fff',true);if(v.target!==null)hit(40,by,w-80,48,()=>act('killConfirm',true));}
 endOverlay();
 }else if(phaseMotion?.key==='identity'){
   // Never paint the private face or its text after the card is closed.
   const bw=Math.min(290,w-40,(h-top-190)/1.5),bh=bw*1.5,bx=(w-bw)/2,by=(h-bh)/2;
   beginOverlay(phaseMotion,w/2,h/2,'identity');
   const back=getRoleImage('weicover',()=>act('imageLoaded'));
   box(bx,by,bw,bh,18,'#173e32','#baa261');
   if(back){c.clip();c.drawImage(back,bx,by,bw,bh);}
   else center('A',h/2+12,30,'#d8c17e',true);
   endOverlay();
 }

 }
 else if(s==='history'||s==='rules'){header(s==='history'?'对局记录':'本局规则','game');let y=top+100;const lines=s==='history'?(g.history.length?g.history:['暂无对局记录']):[`游戏人数：${g.count}人`,`角色模式：${g.mode}`,`投票明细：${g.showVotes?'公开':'隐藏'}`,g.rejectMode==='five'?'5次否决，坏人获胜':`${g.limit}次后下一队免投票`,`随时刺杀：${g.anytime?'开启':'关闭'}`,'本地演示 · 尚未联机'];lines.forEach(t=>{txt(t,24,y,13);box(20,y+17,w-40,1,0,'#e6e7e2');y+=60;});bottom=Math.max(h,y+40);}
 endBody();
 if(!gameScreen)drawPageTransition();
 const joinMotion=presence('join',s==='home'&&v.join?.open?'join':null,timing.dialog);
 if(joinMotion&&s==='home'&&v.join){
  const form=v.join, pw=Math.min(350,w-32), ph=330;
  const px=(w-pw)/2, py=Math.max(top+10,(h-form.keyboardHeight-ph)/2);
  const close=()=>act('closeJoin');
  if(joinMotion.active)v.clearHits();
  shade(joinMotion.progress,.60);
  beginOverlay(joinMotion,w/2,py+ph/2);
  panel(px,py,pw,ph);
  center('加入房间',py+46,21,C.ink,true);
  circle(px+pw-26,py+33,15,'#ebede8');
  txt('×',px+pw-26,py+39,18,C.muted,'center');
  if(!form.pending)hit(px+pw-48,py+11,44,44,close);

  const x=px+18, bw=pw-36, bh=50;
  const fields=[['code','房间号','输入房主分享的 4 位房间号'],['name','昵称','输入 1–12 个字符']];
  fields.forEach(([field,label,placeholder],i)=>{
   const y=py+83+i*77, value=form[field];
   txt(label,x,y-10,16,C.ink,'left',true);
   if(field==='code'){const gap=10,cw=(bw-gap*3)/4;for(let digit=0;digit<4;digit++){const dx=x+digit*(cw+gap);box(dx,y,cw,bh,10,'#fff',form.field===field&&digit===Math.min(3,value.length)?C.green:'#d4d7d1');txt(value[digit]||'—',dx+cw/2,y+33,23,value[digit]?C.ink:'#bdc5bd','center',true);}}
   else{box(x,y,bw,bh,12,'#fff',form.field===field?C.green:'#d4d7d1');txt(value||placeholder,x+16,y+32,value?19:15,value?C.ink:C.muted);}
   if(!form.pending)hit(x,y,bw,bh,()=>act('joinField',{field,rect:{x,y,w:bw,h:bh}}));
  });
  if(form.error)paragraph(form.error,x,py+231,bw,14,'#944e45',21);
  btn(form.pending?'正在加入…':'加入房间',x,py+262,bw,50,()=>act('joinRoom'),true,!form.pending&&/^\d{4}$/.test(form.code)&&!!form.name.trim());
  if(!form.pending)dismissOutside(px,py,pw,ph,close);
  endOverlay();
 }
 
 const drawerMotion=presence('drawer',v.drawer,timing.drawer);
 if(drawerMotion&&(drawerMotion.key!=='avatars'||v.live?.phase==='lobby')){
 if(drawerMotion.active)v.clearHits();
 const d=drawerMotion.key,dh=d==='index'?Math.min(h-top-20,726):d==='invite'?310:d==='history'?400:d==='avatars'?h/2:Math.min(650,h-top-20),dy=h-dh;
 shade(drawerMotion.progress,.5);beginOverlay(drawerMotion,w/2,h,'drawer');
 const inset=d==='avatars'?12:0;
 box(inset,dy,w-inset*2,dh+24,18,'#faf7ee','#d6c49a');box(w/2-19,dy+10,38,3,2,'#b69b60');txt({index:'原型页面索引',invite:'邀请好友',rules:'本局规则',history:'对局记录',basics:'阿瓦隆 · 简明规则',avatars:'选择头像'}[d],20,dy+48,18,C.ink,'left',true);circle(w-37,dy+42,17,'#ebede8');txt('×',w-37,dy+48,19,'#66716a','center');hit(w-54,dy+25,34,34,()=>act('drawer',null));dismissOutside(inset,dy,w-inset*2,dh+24,()=>act('drawer',null));box(20,dy+67,w-40,1,0,'#e6e7e2');
 if(d==='invite'){center('邀请好友输入房间号加入',dy+107,12,C.muted);center(v.live?v.live.code:'8 2 6 4',dy+163,38,C.ink,true);btn('复制房间号',20,dy+191,w-40,52,()=>act('copy'));center('分享内容不会包含任何私人身份信息',dy+272,9,'#929995');}
 else if(d==='index'){
 txt('用于快速审阅全部页面',20,dy+94,11,C.muted);const entries=[...Object.entries(v.titles),['historyDrawer','对局记录抽屉'],['rulesDrawer','规则说明抽屉']];const start=dy+115,end=h-20,offset=v.scroll||0;
 c.save();c.beginPath();c.rect(20,start,w-40,end-start);c.clip();entries.forEach(([key,t],i)=>{const y=start+i*46-offset;txt(String(i+1).padStart(2,'0'),22,y+29,11,C.gold);txt(t,56,y+29,13);txt('›',w-29,y+29,18,'#9ba19d');box(20,y+45,w-40,1,0,'#e7e8e4');if(y>=start&&y+46<=end)hit(20,y,w-40,46,()=>key==='historyDrawer'?act('drawer','history'):key==='rulesDrawer'?act('drawer','rules'):act('preview',key));});c.restore();if(drawerMotion.active)bottom=h+Math.max(0,entries.length*46-(end-start));
 }else if(d==='avatars'&&v.live){
 const start=dy+78,end=h-55,visible=end-start,total=Math.ceil(avatars.length/4)*90,maxScroll=Math.max(0,total-visible),offset=Math.min(maxScroll,v.scroll||0);
 if(drawerMotion.active)bottom=h+maxScroll;
 c.save();c.beginPath();c.rect(24,start,w-48,visible);c.clip();
 const columns=4,cell=(w-56)/columns,used=new Set(v.live.players.filter(p=>p.seat!==v.live.seat).map(p=>p.avatar));
 const first=Math.floor(offset/90)*columns,last=Math.min(avatars.length,Math.ceil((offset+visible+2)/90)*columns);
 for(let i=first;i<last;i++){
 const a=avatars[i],x=24+(i%columns)*cell,y=start+Math.floor(i/columns)*90-offset,r=Math.min(36,cell/2-3),cx=x+cell/2,cy=y+36,disabled=used.has(a.id),current=v.live.players[v.live.seat].avatar===a.id;
 circle(cx,cy,r+2,current?'#1f5544':'#e0e7de');const image=getRoleImage('avatar:'+a.id,()=>act('imageLoaded'));if(image){c.save();if(disabled)c.globalAlpha*=.35;c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.clip();c.drawImage(image,cx-r,cy-r,r*2,r*2);c.restore();}txt(disabled?'已占用':current?'当前':a.name.slice(-3),cx,y+82,10,disabled?C.muted:C.green,'center');const hitTop=Math.max(start,y),hitBottom=Math.min(end,y+88);if(!disabled&&hitBottom>hitTop)hit(x,hitTop,cell,hitBottom-hitTop,()=>act('avatar',a.id));
 }
 c.restore();
 if(drawerMotion.active){
  for(let i=last;i<Math.min(last+columns,avatars.length);i++)getRoleImage('avatar:'+avatars[i].id);
 }
 if(maxScroll){const trackX=w-24,thumbHeight=Math.max(28,visible*visible/total),thumbY=start+(visible-thumbHeight)*offset/maxScroll;box(trackX,start,5,visible,3,'#e1dfd5');box(trackX,thumbY,5,thumbHeight,3,'#819a88');for(let i=0;i<20;i++)hit(trackX-6,start+i*visible/20,17,visible/20,()=>act('avatarScroll',maxScroll*i/19));}
 center('点击未被占用的头像即可更换',h-24,12,C.muted);
 }else if(d==='basics'){
 const sections=[['阵营与目标','5–10 人分为善良与邪恶阵营，身份保密。善良阵营争取完成 3 次任务；邪恶阵营设法破坏任务。'],['每轮怎么玩','队长提名任务队伍，全员投票。严格过半赞成才通过；未通过则更换队长重新组队。'],['秘密执行任务','入选队员秘密提交任务票。好人只能选成功，坏人可选成功或失败。通常 1 张失败票就会让任务失败；7 人及以上第 4 轮需要 2 张失败票。'],['胜负与刺杀','3 次任务失败，邪恶获胜。3 次任务成功后，刺客猜中梅林仍可让邪恶获胜；否则善良获胜。连续否决等特殊规则以房间设置为准。'],['常见角色','梅林知道多数坏人，需隐藏自己；派西维尔辨认梅林与莫甘娜候选；忠臣通过讨论和投票寻找队友。']];let yy=dy+98;
 sections.forEach(([title,text])=>{txt(title,22,yy,15,C.green,'left',true);paragraph(text,22,yy+25,w-44,12,C.muted,19);yy+=title==='秘密执行任务'||title==='胜负与刺杀'?114:95;});
 }else if(d==='rules'){
 const fields=[['游戏人数',g.count+' 人'],['角色模式',g.mode+'模式'],['投票明细',g.showVotes?'公开':'隐藏'],['否决规则',g.rejectMode==='five'?'5 次否决，坏人获胜':g.limit+' 次后下一队免投票'],['刺杀时机',g.anytime?'游戏中随时可刺杀':'满足终局条件后']];fields.forEach(([t,val],i)=>{const y=dy+99+i*48;txt(t,22,y,12,'#7a847d');txt(val,w-22,y,12,C.ink,'right',true);box(20,y+17,w-40,1,0,'#e9eae6');});let y=dy+357;txt('任务规则',22,y,13,C.ink,'left',true);txt('队长选择规定人数的玩家，所有玩家投票决定队伍。',22,y+27,11,C.muted);txt('任务队员在各自设备上秘密提交任务选择。',22,y+49,11,C.muted);txt('胜利条件',22,y+86,13,C.ink,'left',true);txt('完成三次任务后进入刺杀；三次任务失败坏人获胜。',22,y+113,11,C.muted);txt(v.live?'本局规则已锁定':'本地演示 · 规则假设见开发说明',22,y+149,10,C.gold);
  }else{
 const records=v.live?matchHistory(v.live.events,names):g.history.map(title=>({title}));if(!records.length)records.push({title:'暂无对局记录'});
 const start=dy+86,end=h-58,visible=end-start;
 function wrap(value){const rows=[];let line='';setFont(12);for(const ch of value||''){if(c.measureText(line+ch).width>w-86&&line){rows.push(line);line=ch;}else line+=ch;}if(line)rows.push(line);return rows;}
 const rows=records.map(record=>({...record,titleLines:wrap(record.title),detailLines:wrap(record.detail)}));
 rows.forEach(row=>row.height=(row.titleLines.length+row.detailLines.length)*19+20);
 const total=rows.reduce((sum,row)=>sum+row.height,0),maxScroll=Math.max(0,total-visible),offset=Math.min(maxScroll,v.scroll||0);if(drawerMotion.active)bottom=h+maxScroll;
 c.save();c.beginPath();c.rect(20,start,w-44,visible);c.clip();let yy=start+15-offset;
 rows.forEach((row,i)=>{circle(27,yy-4,4,C.green);row.titleLines.forEach((line,n)=>txt(line,44,yy+n*19,12,C.ink));row.detailLines.forEach((line,n)=>txt(line,44,yy+(row.titleLines.length+n)*19,12,C.muted));if(i<rows.length-1)box(26,yy+5,1,row.height-10,0,'#dce1db');yy+=row.height;});c.restore();
 if(maxScroll){const thumb=Math.max(24,visible*visible/total),tx=w-20;box(tx,start,4,visible,2,'#e1dfd5');box(tx,start+(visible-thumb)*offset/maxScroll,4,thumb,2,'#819a88');for(let i=0;i<20;i++)hit(tx-6,start+i*visible/20,16,visible/20,()=>act('historyScroll',maxScroll*i/19));}
 center('记录不会展示私人身份或个人任务选择',h-25,10,C.muted);
 }
 endOverlay();
 }
 const killMotion=presence('kill-confirm',v.confirmKill?v.target:null,timing.dialog);
 if(killMotion&&(killMotion.active||s==='assassinate')){
 if(killMotion.active)v.clearHits();
 const mw=Math.min(350,w-48),mx=(w-mw)/2,my=(h-255)/2;
 shade(killMotion.progress,.5);beginOverlay(killMotion,w/2,h/2);
 panel(mx,my,mw,255);circle(w/2,my+49,24,'#f0dfdc');center('!',my+57,22,'#91433e',true);center('确认刺杀 '+names[killMotion.key]+'？',my+104,19,C.ink,true);center('提交后本局立即结束，无法返回修改。',my+134,12,C.muted);const bw=(mw-49)/2;btn('返回修改',mx+20,my+183,bw,46,()=>act('killConfirm',false),false);box(mx+29+bw,my+183,bw,46,14,'#8f3b36');txt('确认刺杀',mx+29+bw*1.5,my+212,14,'#fff','center',true);hit(mx+29+bw,my+183,bw,46,()=>act('killFinish'));endOverlay();}
 // Task history is a compact, read-only overlay backed by public room events.
 if(v.live&&!v.drawer&&!v.confirmKill&&s!=='identity'){
  for(let i=0;i<5;i++)hit(i*w/5,h-80,w/5,80,()=>act('reviewTask',i));
 }
 const reviewMotion=presence('review',v.live&&!v.drawer&&!v.confirmKill&&s!=='identity'?v.reviewRound:null,timing.popover);
 if(v.live&&reviewMotion&&!v.drawer&&!v.confirmKill&&s!=='identity'){
  if(reviewMotion.active)v.clearHits();
  const round=reviewMotion.key,votes=v.live.events.filter(e=>e.type==='vote'&&e.round===round);const index=v.reviewIndex===null||v.reviewIndex===undefined?votes.length-1:Math.min(v.reviewIndex,votes.length-1),record=votes[index],mission=v.live.events.find(e=>e.type==='mission'&&e.round===round);
  const details=record&&v.live.settings.showVotes&&Array.isArray(record.details)?record.details:null;
  const pw=Math.min(252,w-32),px=Math.max(16,Math.min(w-pw-16,(round+.5)*w/5-pw/2)),groupHeight=(details?64+Math.ceil(g.count/2)*24:100)+(votes.length>1?32:0),ph=groupHeight+72,py=h-92-ph;
  shade(reviewMotion.progress,.20,h-80);
  beginOverlay(reviewMotion,px+pw/2,py+ph);
  dismissOutside(px,py,pw,ph,()=>act('closeReview'));
  box(px,py,pw,ph,12,'#faf7ee','#d6c49a');txt('任务 '+(round+1)+' · 票型',px+16,py+25,15,C.ink,'left',true);txt('×',px+pw-23,py+25,19,C.muted,'center');hit(px+pw-42,py+4,38,36,()=>act('closeReview'));
  if(record){txt(record.yes+' 赞成 / '+record.no+' 反对 · '+(record.approved?'通过':'未通过'),px+16,py+49,13,record.approved?C.green:'#984b45');
   if(details){for(let i=0;i<g.count;i++){const x=px+16+(i%2)*(pw-32)/2,yy=py+72+Math.floor(i/2)*24;txt(shortName(names[i]).slice(0,5),x,yy,13);txt(details[i]?'赞成':'反对',x+(pw-32)/2-10,yy,13,details[i]?C.green:'#984b45','right',true);}}
   else txt('本局不公开个人投票明细',px+16,py+76,13,C.muted);
   if(votes.length>1){const yy=py+groupHeight-12;txt((index+1)+' / '+votes.length+' 次组队',px+pw/2,yy,13,C.muted,'center');link('‹',px+20,yy,()=>act('reviewStep',-1));link('›',px+pw-30,yy,()=>act('reviewStep',1));}
  }else{const skip=v.live.events.some(e=>e.type==='team'&&e.round===round&&e.skip);txt(skip?'本轮队伍免投票执行':'本轮暂无已结束的组队投票',px+16,py+68,13,C.muted);}
  const my=py+groupHeight;box(px+16,my-5,pw-32,1,0,'#e0e5de');txt('执行任务',px+16,my+18,14,C.ink,'left',true);
  if(mission){txt((mission.total-mission.fails)+' 成功票 / '+mission.fails+' 失败票',px+16,my+40,14,mission.success?C.green:'#984b45');txt((mission.success?'任务成功':'任务失败')+' · 匿名票型',px+16,my+59,13,C.muted);}else txt('任务尚未完成，票型暂未公开',px+16,my+45,13,C.muted);
  endOverlay();
  if(reviewMotion.active){for(let i=0;i<5;i++)hit(i*w/5,h-80,w/5,80,()=>act('reviewTask',i));}
 }
 if(v.live&&v.live.host&&!['lobby','ended'].includes(v.live.phase)&&!v.live.returnVote&&!v.drawer&&!v.confirmKill){link('返回大厅',20,top+72,()=>act('requestLobby'),'#e9d7aa');}
 const returnMotion=presence('return-vote',v.live?.returnVote?'return-vote':null,timing.dialog);
 if(returnMotion)shade(returnMotion.progress,.58);
 if(returnMotion?.active){
  v.clearHits();const ph=246,py=(h-ph)/2;
  beginOverlay(returnMotion,w/2,h/2);panel(20,py,w-40,ph);center('房主申请返回等待大厅',py+39,20,C.ink,true);const remaining=Math.max(0,Math.ceil((v.live.returnVote.deadline-Date.now())/1000));center('剩余 '+String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0')+' · 未回应将退出房间',py+78,14,C.muted);center('同意 '+v.live.returnVote.agreed+' / '+v.live.returnVote.total+'（需 '+(v.live.returnVote.needed||Math.floor(v.live.returnVote.total/2)+1)+' 票）',py+113,15,C.green);
  if(v.live.returnVote.responded)center(v.live.returnVote.answer===false?'你已拒绝，等待表决结果':'你已同意，等待表决结果',py+180,15,C.muted);else{const bw=(w-92)/2;btn('继续游戏',40,py+163,bw,48,()=>act('answerLobby',false),false);btn('同意返回',52+bw,py+163,bw,48,()=>act('answerLobby',true));}
  endOverlay();
 }
 if(v.live&&v.live.phase==='lobby'&&v.live.notice){box(20,h-232,w-40,44,10,'#edf1eb');paragraph(v.live.notice,30,h-214,w-60,13,C.green,18);}
 if(v.error){box(16,top+78,w-32,38,10,'#f4e9e7');txt(v.error.slice(0,28),28,top+102,11,'#984b45');}
 return bottom;
}
module.exports={render};
