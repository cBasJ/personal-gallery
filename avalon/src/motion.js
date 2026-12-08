const timing={page:160,dialog:250,drawer:280,popover:180,identity:220,exit:160};

// Canvas uses the same (0.23, 1, 0.32, 1) ease-out as the interface motion recipe.
function easeOut(x){
 let lo=0,hi=1;
 for(let i=0;i<12;i++){
  const t=(lo+hi)/2,u=1-t;
  if(3*u*u*t*.23+3*u*t*t*.32+t*t*t<x)lo=t;
  else hi=t;
 }
 return 1-Math.pow(1-(lo+hi)/2,3);
}

function createMotion({requestFrame,draw,now=Date.now,reduce=()=>false}){
 const tracks=new Map();
 let time=0,needsFrame=false,queued=false;
 function sample(track){
  const elapsed=time-track.start;
  if(elapsed>=track.duration)return track.to;
  if(elapsed<=0)return track.from;
  return track.from+(track.to-track.from)*easeOut(elapsed/track.duration);
 }
 function start(key,from,to,duration){return {key,from,to,duration,start:time};}
 function presence(slot,key,duration,exit=timing.exit){
  if(!requestFrame)return key==null?null:{key,progress:1,active:true};
  let track=tracks.get(slot);
  const active=key!=null;
  if(active&&track?.key!==key){
   track=start(key,0,1,duration);
  }else if(!track){
   return null;
  }else if(active!==Boolean(track.to)){
   track=start(track.key,sample(track),Number(active),active?duration:exit);
  }
  const progress=sample(track);
  if(!active&&progress===0){tracks.delete(slot);return null;}
  tracks.set(slot,track);
  needsFrame=needsFrame||progress!==track.to;
  return {key:track.key,progress,active};
 }
 return {
  begin(){time=now();needsFrame=false;},
  end(){
   if(!needsFrame||queued)return;
   queued=true;
   requestFrame(()=>{queued=false;draw();});
  },
  presence,
  enter(slot,key,duration,initial=true){
   if(!initial&&!tracks.has(slot)&&key!=null)tracks.set(slot,start(key,1,1,0));
   return presence(slot,key,duration,0)?.progress??1;
  },
  finish(slot){
   const track=tracks.get(slot);
   if(track)tracks.set(slot,start(track.key,track.to,track.to,0));
  },
  reset(){tracks.clear();needsFrame=false;},
  get reduced(){return reduce();}
 };
}

module.exports={createMotion,timing};
