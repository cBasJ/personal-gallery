const vm=require('node:vm');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const ctx=new Proxy({measureText:s=>({width:Array.from(s).length*16}),createLinearGradient:()=>({addColorStop:()=>{}})},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
for(const width of [320,360,375,390,393,430,768,1024,1180]) for(const height of [667,740,820,844,932,1024,1080,1366]) {
 const wx={createCanvas:()=>({getContext:()=>ctx}),getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio:2,safeArea:{top:44}}),onTouchStart:()=>{},onTouchEnd:()=>{},onError:()=>{},onUnhandledRejection:()=>{}};
 const sandbox={wx,console,require:p=>require('../'+p)};
 vm.createContext(sandbox);vm.runInContext(fs.readFileSync('game.js','utf8'),sandbox);
 vm.runInContext(`for (const n of [5,10]) {game.count=n;game.start();for (const name of Object.keys(titles)) {screen=name;draw();for (const t of targets) {if(t.x<0||t.x+t.w>width)throw Error('按钮超出画布 '+name);}}}`,sandbox);
 vm.runInContext(`game.count=5;game.mode='经典';drawer=null;act('start');if(screen!=='identity')throw Error('未进入身份确认');act('reveal');act('hide');act('team',0);act('team',1);act('submitTeam');if(screen!=='vote')throw Error('未进入投票');act('choice',true);act('voteSubmit');if(!voteSubmitted)throw Error('未进入投票等待');act('voteFinish',true);act('voteContinue');if(screen!=='mission')throw Error('未进入任务');act('missionChoice','success');act('missionSubmit');if(!missionSubmitted)throw Error('未进入任务等待');act('missionFinish');act('missionContinue');if(screen!=='game'||game.good!==1)throw Error('任务流程错误');act('drawer','rules');if(targets.length!==2)throw Error('抽屉下层按钮穿透');act('drawer',null);`,sandbox);
 assert.ok(true);
}
console.log('页面检查通过：9种画布宽度、8种高度、5/10人、全部页面绘制与按钮边界');
