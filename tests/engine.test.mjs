import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validate,standings,rank,forecast,bounds,nightDistribution,bestOfFive,nextGame,eligibleSubs,subTeams,shortName,rosterOrder,readAddress,writeAddress,sortRows,preferenceKey,filterRows,versionFrom,isNewer,gameWinner,gamesWon} from '../engine.mjs';
const seed=()=>{const s=JSON.parse(readFileSync(new URL('../data/season.json',import.meta.url)));s.matches=[];s.rules.scheduleComplete=false;return s};
const match=(id,home,away,games,status='completed',phase='regular')=>({id,date:'2027-01-07',home,away,phase,status,games});
test('54 teams, seven divisions, 27 playoff spots; neutral baseline',()=>{let s=validate(seed());assert.equal(s.teams.length,54);assert.equal(s.divisions.length,7);assert.equal(s.divisions.reduce((a,d)=>a+d.playoffSpots,0),27);let f=forecast(s,'B #1');assert.equal(f.teams.length,10);assert.equal(f.teams.find(t=>t.id===32).playoff,.5);assert.equal(f.teams[0].placements[0],.1);});
test('rank by game percentage, not raw wins; ties share rank',()=>{let s=seed();s.matches=[match('a',32,27,[[25,20],[25,20],[25,20],[20,25]]),match('b',28,29,[[25,20],[25,20],[20,25],[20,25]]),match('c',28,30,[[25,20],[25,20],[25,20],[20,25]])];let r=rank(standings(validate(s)).filter(x=>x.division==='B #1'));assert.equal(r.find(x=>x.id===32).pct,.75);assert.equal(r.find(x=>x.id===28).pct,.625);assert.ok(r.find(x=>x.id===32).rank<r.find(x=>x.id===28).rank);assert.equal(forecast(s,'B #1').mode,'unavailable');});
test('postseason does not affect regular stats; series stops after third win',()=>{let s=seed();s.matches=[match('p',32,27,[[25,20],[25,20],[25,20]],'completed','semifinal')];let r=standings(validate(s)).find(x=>x.id===32);assert.equal(r.w,0);assert.equal(r.postW,3);s.matches[0].games.push([25,20]);assert.throws(()=>validate(s));});
test('simulation normalizes and is deterministic; cancelled game omitted',()=>{let s=seed();s.rules.scheduleComplete=true;s.matches=[match('a',32,27,[],'scheduled'),match('b',32,28,[],'cancelled')];validate(s);let f=forecast(s,'B #1',{iterations:1000});assert.deepEqual(f,forecast(s,'B #1',{iterations:1000}));assert.ok(Math.abs(f.teams.reduce((a,t)=>a+t.playoff,0)-5)<1e-9);assert.equal(bounds(s,standings(s).find(x=>x.id===32)).remaining,4);assert.ok(f.teams.every(t=>Math.abs(t.placements.reduce((a,x)=>a+x,0)-1)<1e-9));});
test('invalid scores and duplicate fixtures rejected',()=>{let s=seed();s.matches=[match('a',32,27,[[25,25],[25,20],[25,20],[20,25]])];assert.throws(()=>validate(s));s.matches=[match('a',32,27,[],'scheduled'),match('a',32,28,[],'scheduled')];assert.throws(()=>validate(s));});
test('series and nightly distributions',()=>{assert.equal(bestOfFive(.5),.5);assert.deepEqual(nightDistribution(.5),[.0625,.25,.375,.25,.0625]);});
test('next game night: season start, weekly rollover and season end',()=>{
 const at=today=>nextGame('2027-01-07','2027-04',today);
 const view=d=>{const g=at(d);return [g.label,g.date,g.days]};
 assert.deepEqual(view(new Date(2026,11,31)),['Season starts','2027-01-07',7]);
 assert.deepEqual(view(new Date(2027,0,7,23,59)),['Season starts','2027-01-07',0]);
 assert.deepEqual(view(new Date(2027,0,8)),['Next game','2027-01-14',6]);
 assert.deepEqual(view(new Date(2027,0,14,22,0)),['Next game','2027-01-14',0]);
 assert.deepEqual(view(new Date(2027,0,15)),['Next game','2027-01-21',6]);
 assert.deepEqual(view(new Date(2027,2,12)),['Next game','2027-03-18',6]);
 assert.deepEqual(view(new Date(2027,3,29)),['Next game','2027-04-29',0]);
 assert.deepEqual(view(new Date(2027,3,30)),['Season complete',null,null]);
});
test('team captain is optional but must be short text',()=>{
 const s=seed();s.teams[0].captain='Pat Example';assert.doesNotThrow(()=>validate(s));
 for(const bad of [5,{},'x'.repeat(101)]){s.teams[0].captain=bad;assert.throws(()=>validate(s),/Invalid team/)}
});
const fixture=(id,home,away,time,venue,date='2027-01-14')=>({id,date,time,venue,home,away,phase:'regular',status:'scheduled',games:[]});
test('sub list covers the team division and lower only',()=>{
 const s=seed();s.subs=[{name:'Top',division:'uBB'},{name:'Above',division:'BB'},{name:'Same',division:'B'},{name:'Mixed',division:'B/BB'},{name:'Lower',division:'C+/C'}];validate(s);
 assert.deepEqual(eligibleSubs(s,32).map(x=>x.name),['Same','Mixed','Lower']);assert.deepEqual(eligibleSubs(s,38).map(x=>x.name),['Same','Mixed','Lower']);
 for(const bad of [[{name:'',division:'C'}],[{name:'A',division:'Z'}],{}]){s.subs=bad;assert.throws(()=>validate(s),/Invalid sub/)}
});
test('sub teams: same division or lower, not playing at that time, same venue first',()=>{
 const s=seed(),ids=d=>s.teams.filter(t=>t.division===d).map(t=>t.id),[a,b,c,d]=ids('C'),[e,f]=ids('C+'),[g,h]=ids('B #2');
 s.matches=[fixture('own',g,h,'18:30','North'),fixture('clash',e,f,'18:30','South'),fixture('near',a,b,'19:50','North'),fixture('far',c,d,'21:10','South')];
 const found=subTeams(s,g,s.matches[0]),got=found.map(x=>x.team.id);
 assert.deepEqual(got,[a,b,c,d]);assert.equal(found[0].sameVenue,true);assert.equal(found[2].sameVenue,false);
 s.rules.scheduleComplete=true;const all=subTeams(s,g,s.matches[0]);
 assert.ok(all.length>4&&all.slice(4).every(x=>!x.fixture));
 assert.ok(all.every(x=>![g,h,e,f].includes(x.team.id)&&!['uBB','BB #1','BB #2'].includes(x.team.division)));
 assert.deepEqual(subTeams(s,g,{...s.matches[0],time:''}),[]);
});
test('committed rosters list each captain among the players',()=>{
 const s=validate(seed()),rostered=s.teams.filter(t=>t.players);
 assert.equal(rostered.length,47);assert.ok(rostered.every(t=>t.players.some(p=>p.name===t.captain)&&t.players.every(p=>['M','F'].includes(p.gender))));
 for(const bad of [[5],['Pat E.'],[{name:'Pat E.',gender:'x'}]]){s.teams[0].players=bad;assert.throws(()=>validate(s),/Invalid team/)}
});
test('names are shortened to first name and last initial',()=>{
 for(const [full,short] of [['Pat Example','Pat E.'],['Pat (Nick) Example','Pat E.'],['Pat Example (Maiden)','Pat E.'],['Pat Example, Jr.','Pat E. Jr.'],['Pat van Example','Pat E.'],['  Pat   Example ','Pat E.'],['Pat E.','Pat E.'],['Pat E. Sr.','Pat E. Sr.'],['Pat','Pat']])assert.equal(shortName(full),short,full);
});
test('roster lists the captain first, then everyone A-Z by first name',()=>{
 const players=['Zed A.','bo C.','Cap T.','Amy Z.','Amy B.'].map(name=>({name,gender:'F'})),names=t=>rosterOrder(t).map(p=>p.name);
 assert.deepEqual(names({captain:'Cap T.',players}),['Cap T.','Amy B.','Amy Z.','bo C.','Zed A.']);
 assert.deepEqual(names({players}),['Amy B.','Amy Z.','bo C.','Cap T.','Zed A.']);
 assert.equal(players[0].name,'Zed A.');assert.deepEqual(rosterOrder({}),[]);
});
test('sub teams: games that overlap in time are not free',()=>{
 const s=seed(),[a,b,c,d,e,f]=s.teams.filter(t=>t.division==='C').concat(s.teams.filter(t=>t.division==='C+')).map(t=>t.id),[g,h]=s.teams.filter(t=>t.division==='B #2').map(t=>t.id);
 s.matches=[fixture('own',g,h,'19:50','North'),fixture('late',a,b,'20:15','South'),fixture('early',c,d,'18:30','South'),fixture('after',e,f,'21:10','South')];
 assert.deepEqual(subTeams(s,g,s.matches[0]).map(x=>x.team.id).sort((x,y)=>x-y),[c,d,e,f].sort((x,y)=>x-y));
});
test('results recorded as games won count toward standings without point scores',()=>{
 const s=seed();s.matches=[{...match('a',32,27,[]),wins:[3,1]}];
 const r=standings(validate(s)).find(t=>t.id===32);assert.deepEqual([r.w,r.l,r.pf,r.nights],[3,1,0,1]);assert.ok(r.elo>1500);
 for(const bad of [{wins:[3,0]},{wins:[5,-1]},{wins:[3,1],status:'scheduled'},{wins:[3,1],games:[[25,1]]},{wins:[2,2],phase:'final'}]){s.matches=[{...match('a',32,27,[]),...bad}];assert.throws(()=>validate(s),undefined,JSON.stringify(bad))}
 s.matches=[{...match('a',32,27,[]),wins:[3,2],phase:'final'}];validate(s);
});
test('a sub listed for two levels is available at either one',()=>{
 const s=seed(),c=s.teams.find(t=>t.division==='C').id;s.subs=[{name:'Both',division:'C+/C'}];validate(s);
 assert.deepEqual(eligibleSubs(s,c).map(x=>x.name),['Both']);
 for(const bad of ['C/Z','Z/C']){s.subs[0].division=bad;assert.throws(()=>validate(s),/Invalid sub/,bad)}
});
test('the address keeps the page, division and team across a refresh',()=>{
 const s=seed(),hash=writeAddress({view:'subs',division:'C+',team:46});
 assert.deepEqual(readAddress(hash,s,true),{view:'subs',division:'C+',team:46});
 assert.deepEqual(readAddress('',s,true),{});
 assert.deepEqual(readAddress('#data',s,true),{});assert.equal(readAddress('#data',s,false).view,'data');
 assert.deepEqual(readAddress('#history/B%20%231/1',s,true),{view:'history',division:'B #1'});
 assert.deepEqual(readAddress('#bogus/Z/x%',s,true),{});
});
test('table rows sort by any column, both ways, keeping the given order for ties',()=>{
 const rows=[{keys:['Zed','M',10]},{keys:['amy','F',9]},{keys:['Bo','M',2]},{keys:['Cat','F',30]}],first=(c,d)=>sortRows(rows,c,d).map(r=>r.keys[0]);
 assert.deepEqual(first(0,1),['amy','Bo','Cat','Zed']);
 assert.deepEqual(first(1,1),['amy','Cat','Zed','Bo']);
 assert.deepEqual(first(1,-1),['Zed','Bo','amy','Cat']);
 assert.deepEqual(first(2,1),['Bo','amy','Zed','Cat']);
 assert.equal(rows[0].keys[0],'Zed');
});
test('every team has a confirmed name and a captain',()=>{
 for(const t of seed().teams){assert.ok(t.captain,'captain '+t.id);assert.doesNotMatch(t.name,/^Team \d+$/);assert.equal(t.nameNeedsVerification,false)}
});
test('a captain without a roster can still have a recorded gender',()=>{
 for(const t of seed().teams.filter(x=>!x.players))assert.ok(['M','F'].includes(t.captainGender),'team '+t.id);
 const s=seed();s.teams[0].captainGender='x';assert.throws(()=>validate(s),/Invalid team/);
});

test('preferred order: your level first, then lower levels, closest level first',()=>{
 const game={time:'19:50'},key=(time,drive,same=false,levelsBelow=0)=>preferenceKey(game,time?{time}:null,same,drive,levelsBelow);
 const want=[
  key('18:30',undefined,true),key(null),key('18:30',1.9),key('21:10',3.1),key('18:30',3.1),key('21:10',10.6),key('21:10',undefined),
  key('18:30',undefined,true,1),key('21:10',1.9,false,1),key(null,undefined,false,1),
  key('18:30',undefined,true,2),key(null,undefined,false,2)
 ];
 assert.deepEqual([...want].reverse().sort(),want);
});
test('every venue has miles and minutes to every other venue',()=>{
 const {venues}=seed();
 for(const a of venues)for(const b of venues)if(a!==b){for(const k of ['miles','minutes'])assert.ok(a[k]?.[b.name]>0,k+' '+a.name+' to '+b.name)}
});

test('column filters: first column contains, others match exactly, all combined',()=>{
 const rows=[{values:['Heidi C. (captain)','(F)','B #2']},{values:['Andrew S.','(M)','B #2']},{values:['Andrea K.','(F)','C+']}];
 const names=f=>filterRows(rows,f).map(r=>r.values[0]);
 assert.equal(names({}).length,3);
 assert.deepEqual(names({0:' andre '}),['Andrew S.','Andrea K.']);
 assert.deepEqual(names({0:'andre',1:'(F)'}),['Andrea K.']);
 assert.deepEqual(names({2:'C'}),[]);
 assert.deepEqual(names({1:'',2:'B #2'}),['Heidi C. (captain)','Andrew S.']);
});

test('page versions are read from the footer and compared as numbers',()=>{
 assert.equal(versionFrom('<footer>Volleyball · v0.1.41 · Updated 2027-01-01</footer>'),'0.1.41');
 assert.equal(versionFrom('no version here'),null);
 assert.equal(isNewer('0.1.100','0.1.9'),true);
 assert.equal(isNewer('0.2.0','0.1.9'),true);
 assert.equal(isNewer('0.1.9','0.1.9'),false);
 assert.equal(isNewer(null,'0.1.9'),false);
});

test('announcement is optional short text',()=>{
 const s=seed();s.announcement='No games Jan 14.';assert.doesNotThrow(()=>validate(s));
 for(const bad of [5,'x'.repeat(201)]){s.announcement=bad;assert.throws(()=>validate(s),/Invalid announcement/)}
});
test('game winner needs no minimum score, so time-shortened games count',()=>{assert.equal(gameWinner(25,23),'home');assert.equal(gameWinner('12','18'),'away');assert.equal(gameWinner(20,20),null);assert.equal(gameWinner('','18'),null);});
test('games won counts finished games and ignores blank ones',()=>{assert.deepEqual(gamesWon([[25,20],[18,25],[27,25],[14,11],['','']]),[3,1]);assert.deepEqual(gamesWon([]),[0,0]);});
