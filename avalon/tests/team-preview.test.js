const {test}=require('node:test');const assert=require('node:assert/strict');const {Rooms}=require('../server/rooms');
test('captain previews are public, validated and cleared after submission',()=>{
 const rooms=new Rooms();const {code}=rooms.create('p0',{count:5},'玩家0');for(let i=1;i<5;i++)rooms.join('p'+i,code,'玩家'+i);
 const room=rooms.get(code);const send=(i,c,p={})=>rooms.command('p'+i,code,c,p,crypto.randomUUID(),room.revision,rooms.stageKey(room));
 for(let i=0;i<5;i++)send(i,'ready',{ready:true});send(0,'start');for(let i=0;i<5;i++)send(i,'identity');const captain=room.game.captain,other=(captain+1)%5;
 send(captain,'previewTeam',{team:[0]});assert.deepEqual(rooms.view(room,'p'+other).previewTeam,[0]);assert.equal(room.game.phase,'team');assert.deepEqual(room.game.team,[]);
 assert.throws(()=>send(other,'previewTeam',{team:[1]}),/队长/);assert.throws(()=>send(captain,'previewTeam',{team:[0,0]}),/无效/);assert.throws(()=>send(captain,'previewTeam',{team:[99]}),/无效/);
 send(captain,'previewTeam',{team:[]});assert.deepEqual(rooms.view(room,'p'+other).previewTeam,[]);
 send(captain,'team',{team:[0,1]});assert.deepEqual(rooms.view(room,'p'+other).previewTeam,[]);assert.equal(room.game.phase,'vote');
});
