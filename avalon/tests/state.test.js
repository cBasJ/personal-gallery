const assert=require('node:assert/strict');
const {createGame}=require('../src/state');
function team(g){g.team=Array.from({length:g.teamSize()},(_,i)=>i);g.submitTeam();}
const five=createGame();five.start();for(let i=0;i<5;i++){team(five);five.resolveVote(false);}assert.equal(five.winner,'evil');
const skip=createGame();skip.rejectMode='skip';skip.limit=2;skip.start();for(let i=0;i<2;i++){team(skip);skip.resolveVote(false);}assert.equal(skip.skip,true);team(skip);assert.equal(skip.phase,'mission');assert.equal(skip.rejects,0);assert.equal(skip.skip,false);
const win=createGame();win.start();for(let i=0;i<3;i++){team(win);win.resolveVote(true);win.resolveMission(0);}assert.equal(win.phase,'assassinate');win.kill(win.assigned.indexOf('梅林'));assert.equal(win.winner,'evil');assert.throws(()=>win.kill(0));
const anytime=createGame();anytime.anytime=true;anytime.start();anytime.kill(anytime.assigned.indexOf('梅林'));assert.equal(anytime.winner,'evil');
const locked=createGame();locked.start();assert.throws(()=>locked.kill(0));
for(let n=5;n<=10;n++){const g=createGame();g.count=n;assert.equal(g.roles().length,n);assert.equal(g.validateRoles(),null);g.round=3;assert.equal(g.failThreshold(),n>=7?2:1);}
console.log('规则检查通过：五次否决、免投执行、任务终局、刺杀、人数配置');
