const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createMotion, timing } = require('../src/motion');
const { render } = require('../src/figma-view');
const { createGame } = require('../src/state');

function clock(reduce=()=>false){
 let time=0,draws=0;
 const frames=[];
 const motion=createMotion({now:()=>time,reduce,requestFrame:callback=>frames.push(callback),draw:()=>{draws++;}});
 return {
  motion,frames,
  at(next){time=next;motion.begin();},
  drawCount:()=>draws
 };
}

test('motion retargets from its current frame and stops scheduling when settled',()=>{
 const {motion,frames,at,drawCount}=clock();
 const presence=key=>motion.presence('join',key,timing.dialog);
 at(0);assert.equal(presence('join').progress,0);motion.end();
 at(40);const opening=presence('join').progress;motion.end();
 assert.ok(opening>0&&opening<1);
 assert.equal(frames.length,1);
 assert.equal(presence(null).progress,opening);
 at(80);const closing=presence(null);
 assert.equal(closing.active,false);
 assert.ok(closing.progress<opening);
 assert.equal(presence('join').progress,closing.progress);
 frames.shift()();assert.equal(drawCount(),1);
 at(80+timing.dialog);assert.equal(presence('join').progress,1);motion.end();
 assert.equal(frames.length,0);
});

test('identity exit paints only the card back, and reduced motion removes the scale',()=>{
 let reduce=false;
 const {motion,at}=clock(()=>reduce);
 const scales=[],texts=[],hits=[];
 const ctx=new Proxy({
  globalAlpha:1,
  scale:(x,y)=>scales.push([x,y]),
  fillText:text=>texts.push(text),
  measureText:text=>({width:text.length*14}),
  createLinearGradient:()=>({addColorStop(){}})
 },{get:(target,key)=>target[key]??(()=>{})});
 const game=createGame();
 game.assigned=['梅林'];
 const view={ctx,motion,w:390,h:844,game,names:['甲','乙','丙','丁','戊'],selected:[],hit:(...hit)=>hits.push(hit),clearHits:()=>{hits.length=0;},go(){},act(){}};
 at(0);render({...view,screen:'game'});
 at(20);render({...view,screen:'identity',revealed:true});
 assert.ok(scales.some(([x])=>x<1));
 at(20+timing.identity);render({...view,screen:'identity',revealed:true});
 assert.ok(texts.includes('梅林'));
 texts.length=0;scales.length=0;
 at(260);render({...view,screen:'game'});
 assert.ok(texts.includes('A'));
 assert.ok(!texts.includes('梅林'));
 assert.ok(!texts.includes('私人身份 · 请勿展示给他人'));
 reduce=true;scales.length=0;
 at(300);render({...view,screen:'identity',revealed:true});
 assert.ok(scales.length>0);
 assert.ok(scales.every(([x,y])=>x===1&&y===1));
});
