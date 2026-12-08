const assert=require('node:assert/strict');const {test}=require('node:test');const {Rooms}=require('../server/rooms');const {avatars}=require('../src/avatars');
test('room avatars are unique, editable only by their owner and survive rejoining',()=>{const rooms=new Rooms();const {code}=rooms.create('p0',{count:10},'房主');for(let i=1;i<10;i++)rooms.join('p'+i,code,'玩家'+i);let state=rooms.poll('p0',code);assert.equal(new Set(state.players.map(p=>p.avatar)).size,10);const occupied=state.players[1].avatar;const free=avatars.find(a=>!state.players.some(p=>p.avatar===a.id)).id;const command=(who,avatar,extra={})=>rooms.command(who,code,'avatar',{avatar,...extra},crypto.randomUUID(),rooms.get(code).revision);assert.throws(()=>command('p0',occupied),/已被/);assert.throws(()=>command('p0',999),/无效/);const next=command('p0',free,{seat:1});assert.equal(next.players[0].avatar,free);assert.equal(next.players[1].avatar,occupied);assert.equal(rooms.join('p0',code,'房主').players[0].avatar,free);const room=rooms.get(code);room.players.forEach(p=>delete p.avatar);state=rooms.poll('p0',code);assert.equal(new Set(state.players.map(p=>p.avatar)).size,10);assert(state.players.every(p=>avatars.some(a=>a.id===p.avatar)));});

test('players keep their lobby avatars through all game phases', () => {
 const rooms=new Rooms();
 const {code}=rooms.create('host',{},'房主');
 const room=rooms.get(code);
 const original=room.players[0].avatar;
 const replacement=avatars.find(avatar=>avatar.id!==original).id;
 const change=()=>rooms.command('host',code,'avatar',{avatar:replacement},crypto.randomUUID(),room.revision);

 for(const phase of ['identity','team','vote','voteResult','mission','missionResult','assassinate','ended']){
  room.game.phase=phase;
  rooms.syncStage(room);
  assert.throws(change,/仅在房间大厅可以更换头像/);
  assert.equal(room.players[0].avatar,original);
 }

 room.game.phase='lobby';
 assert.equal(change().players[0].avatar,replacement);
});
