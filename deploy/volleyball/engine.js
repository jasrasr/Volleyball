/*
File Name: volleyball/engine.js
Author: Jason Lamb (with help from ChatGPT and Claude)
Description: Standings and forecast calculations
Revision: 1.0.18
Created Date: 2026-12-31
Modified Date: 2027-01-01
Changelog: Rev 1.0.18 - Count games won.; Rev 1.0.17 - Decide the winner of a game.; Rev 1.0.16 - Say match instead of fixture in messages.; Rev 1.0.15 - Add the announcement banner.; Rev 1.0.14 - Read and compare page versions.; Rev 1.0.13 - Rank your division level first.; Rev 1.0.12 - Rank free players at your level higher.; Rev 1.0.11 - Add table column filtering.; Rev 1.0.10 - Order by drive time.; Rev 1.0.9 - Add the preferred-order key with venue distance.; Rev 1.0.8 - Validate captain gender.; Rev 1.0.7 - Sort table rows.; Rev 1.0.6 - Read and write the page address.; Rev 1.0.5 - Offer two-level subs to the lower level.; Rev 1.0.4 - Support games-won results.; Rev 1.0.3 - Exclude teams with overlapping games from the sub finder.; Rev 1.0.2 - Validate and order players with gender.; Rev 1.0.1 - Next game dates, sub eligibility, short names and roster order.; Rev 1.0.0 - Initial public website mirror.
*/
// League calculations are independent of the UI. No historical season inputs.
export const BASE_ELO=1500;
export const K=24;
export const rate=(w,l)=>w+l?w/(w+l):null;
export const probability=(a,b)=>1/(1+10**((b-a)/400));
export const bestOfFive=p=>p**3*(1+3*(1-p)+6*(1-p)**2);
export const nightDistribution=p=>[0,1,2,3,4].map(w=>[1,4,6,4,1][w]*p**w*(1-p)**(4-w));
const fail=m=>{throw new Error(m)};
const scoreGames=m=>m.games??[];
// Games won by the first and second team.
export function gamesWon(games){
 const winners=games.map(([home,away])=>gameWinner(home,away));
 return ['home','away'].map(side=>winners.filter(w=>w===side).length);
}
// Who took a game. No 25-point minimum: games can be cut short for time.
export function gameWinner(home,away){
 if(String(home)===''||String(away)===''||Number(home)===Number(away))return null;
 return Number(home)>Number(away)?'home':'away';
}
// League nights are weekly from the start date, so they fall on Thursdays.
// A game night stays "next" for the whole of that day, in the viewer's local date.
export function nextGame(startDate,endMonth,now=new Date()){
 const DAY=864e5,start=Date.parse(startDate),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
 const game=start+Math.max(0,Math.ceil((today-start)/(7*DAY)))*7*DAY,date=new Date(game).toISOString().slice(0,10);
 const label=today>start?'Next game':'Season starts';
 if(date.slice(0,7)>endMonth)return {label:'Season complete',date:null,days:null};
 return {label,date,days:(game-today)/DAY};
}
// "BB #1" and "BB #2" are one skill level. Divisions are listed strongest first.
export const levels=s=>[...new Set(s.divisions.map(d=>d.id.replace(/ #\d+$/,'')))];
// A sub listed for two levels ("C+/C") can play at either, so the lower one
// decides who may use them. Returns -1 if any listed level is unknown.
function lowest(order,listed){
 const found=String(listed).split('/').map(x=>order.indexOf(x.replace(/ #\d+$/,'')));
 return found.includes(-1)?-1:Math.max(...found);
}
function atOrBelow(s,teamId){
 const order=levels(s),own=lowest(order,s.teams.find(t=>t.id===teamId)?.division);
 return division=>own>=0&&lowest(order,division)>=own;
}
export function eligibleSubs(s,teamId){const ok=atOrBelow(s,teamId);return (s.subs??[]).filter(p=>ok(p.division))}
// Teams that could lend a player for one fixture: same division or lower and not
// playing at that time. Same venue first, then other venues, then teams off that
// night (listed only once the schedule is complete, otherwise it is unknown).
// A match night slot lasts 80 minutes (6:30, 7:50, 9:10); some venues start off-grid.
const minutes=time=>{const [h,m]=time.split(':').map(Number);return h*60+m};
export function subTeams(s,teamId,game){
 if(!game?.time)return [];
 const ok=atOrBelow(s,teamId);
 const tonight=s.matches.filter(m=>m.date===game.date&&['scheduled','completed'].includes(m.status));
 return s.teams.filter(t=>t.id!==teamId&&ok(t.division)).flatMap(team=>{
  const games=tonight.filter(m=>m.home===team.id||m.away===team.id);
  if(games.some(m=>!m.time||Math.abs(minutes(m.time)-minutes(game.time))<80))return [];
  if(!games.length)return s.rules.scheduleComplete?[{team,fixture:null,sameVenue:false}]:[];
  const local=games.find(m=>game.venue&&m.venue===game.venue);
  return [{team,fixture:local??games[0],sameVenue:Boolean(local)}];
 }).sort((a,b)=>b.sameVenue-a.sameVenue||Boolean(b.fixture)-Boolean(a.fixture)||a.team.id-b.team.id);
}
// Text key for the preferred order of borrowable teams. Your division level comes
// first, then each lower level in turn. Within a level: same location, then teams
// off that night (your level only), then the shortest drive time to the game, then
// later start times before earlier ones (nearer first), and for lower levels, teams
// off that night last. An unknown drive time sorts after known ones.
export function preferenceKey(game,fixture,sameVenue,driveMinutes,levelsBelow=0){
 if(!fixture)return levelsBelow+(levelsBelow?'3':'1');
 const drive=sameVenue?0:Number.isFinite(driveMinutes)?Math.round(driveMinutes):99999;
 const gap=fixture.time&&game.time?minutes(fixture.time)-minutes(game.time):0;
 return levelsBelow+(sameVenue?'0':'2')+String(drive).padStart(5,'0')+(gap>0?'0':'1')+String(Math.abs(gap)).padStart(4,'0')+(fixture.time??'');
}
// Only a first name and last initial are stored and published. Suffixes are kept
// so a Jr. and a Sr. stay distinct; nicknames and maiden names are dropped.
export function shortName(name){
 let text=String(name).replace(/\([^)]*\)/g,' ').trim();
 const suffix=text.match(/[ ,]+(Jr|Sr)\.?$/i);
 if(suffix)text=text.slice(0,suffix.index);
 const parts=text.split(/[\s,]+/).filter(Boolean);
 const short=parts.length>1?parts[0]+' '+parts.at(-1)[0].toUpperCase()+'.':parts[0]??'';
 return suffix?short+' '+suffix[1]+'.':short;
}
export function rosterOrder(team){
 return [...(team?.players??[])].sort((a,b)=>(b.name===team.captain)-(a.name===team.captain)||a.name.localeCompare(b.name,'en',{sensitivity:'base'}));
}
// The address (#page/division/team) is what lets a refresh stay where you were.
const VIEWS=['standings','forecasts','schedule','subs','history','data'];
export const writeAddress=({view,division,team})=>'#'+[view,division,team??''].map(x=>encodeURIComponent(x)).join('/');
export function readAddress(hash,s,publicMode){
 let parts;try{parts=String(hash).replace(/^#/,'').split('/').map(decodeURIComponent)}catch{return {}}
 const [view,division,team]=parts,found={};
 if(VIEWS.includes(view)&&!(publicMode&&view==='data'))found.view=view;
 if(s.divisions.some(d=>d.id===division)){found.division=division;if(s.teams.some(t=>t.id===Number(team)&&t.division===division))found.team=Number(team)}
 return found;
}
// Rows carry one sort key per column. Array.sort is stable, so ties keep their order.
// Column filters for a table: the first column matches any part of the text, the
// others must match the chosen value exactly. Empty filters are ignored.
export function filterRows(rows,filters){
 const active=Object.entries(filters).map(([i,v])=>[Number(i),Number(i)?v:v.trim().toLowerCase()]).filter(([,v])=>v);
 return rows.filter(r=>active.every(([i,v])=>i?r.values[i]===v:r.values[i].toLowerCase().includes(v)));
}
// The page footer reads "v1.2.3 · Updated …".
export function versionFrom(html){return /v(\d+\.\d+\.\d+) · Updated/.exec(String(html))?.[1]??null}
export function isNewer(candidate,current){
 if(!candidate||!current)return false;
 const a=candidate.split('.').map(Number),b=current.split('.').map(Number),i=a.findIndex((n,j)=>n!==b[j]);
 return i>=0&&a[i]>b[i];
}
export function sortRows(rows,column,direction){
 return [...rows].sort((a,b)=>{const x=a.keys[column],y=b.keys[column];return direction*(typeof x==='number'?x-y:String(x).localeCompare(String(y),'en',{sensitivity:'base'}))});
}
export function validate(s){
 if(s.schemaVersion!==1||!Array.isArray(s.teams)||!Array.isArray(s.matches)||!Array.isArray(s.divisions))fail('Unsupported season file');
 const ids=new Set(s.teams.map(t=>t.id)), divs=new Set(s.divisions.map(d=>d.id)), matchIds=new Set();
 if(ids.size!==s.teams.length||divs.size!==s.divisions.length)fail('Duplicate team or division');
 for(const t of s.teams)if(!Number.isInteger(t.id)||!t.name||!divs.has(t.division)||(t.captain!==undefined&&(typeof t.captain!=='string'||t.captain.length>100))||![undefined,'M','F'].includes(t.captainGender)||(t.players!==undefined&&(!Array.isArray(t.players)||!t.players.every(x=>typeof x?.name==='string'&&x.name.length<=100&&[undefined,'M','F'].includes(x.gender)))))fail('Invalid team');
 if(s.announcement!==undefined&&(typeof s.announcement!=='string'||s.announcement.length>200))fail('Invalid announcement');
 if(s.subs!==undefined&&(!Array.isArray(s.subs)||!s.subs.every(p=>typeof p?.name==='string'&&p.name.trim()&&p.name.length<=100&&typeof p.division==='string'&&lowest(levels(s),p.division)>=0&&[undefined,'M','F'].includes(p.gender))))fail('Invalid sub');
 for(const d of s.divisions){const n=s.teams.filter(t=>t.division===d.id).length;if(!Number.isInteger(d.playoffSpots)||d.playoffSpots<0||d.playoffSpots>n)fail('Invalid playoff spots')}
 for(const m of s.matches){
  if(!m.id||matchIds.has(m.id))fail('Duplicate or missing match ID');matchIds.add(m.id);
  if(!ids.has(m.home)||!ids.has(m.away)||m.home===m.away)fail('Invalid teams');
  if(s.teams.find(t=>t.id===m.home).division!==s.teams.find(t=>t.id===m.away).division)fail('Cross-division match not supported until rules confirmed');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(m.date)||Number.isNaN(Date.parse(m.date)))fail('Invalid match date');
  if(!['regular','semifinal','final'].includes(m.phase)||!['scheduled','completed','postponed','cancelled'].includes(m.status))fail('Invalid match phase/status');
  if(m.status!=='completed'&&scoreGames(m).length)fail('Only completed matches may have results');
  const games=scoreGames(m);let w=0,l=0;
  // "wins" records games won per side when point scores are not kept.
  if(m.wins!==undefined){
   const [a,b]=Array.isArray(m.wins)?m.wins:[];
   if(m.status!=='completed'||games.length||m.wins.length!==2||![a,b].every(x=>Number.isInteger(x)&&x>=0)||(m.phase==='regular'?a+b!==4:Math.max(a,b)!==3||Math.min(a,b)===3))fail('Invalid games-won result');
  }else if(m.status==='completed'){
   if(m.phase==='regular'&&games.length!==4)fail('Regular nights require exactly 4 games');
   for(const g of games){if(w===3||l===3){if(m.phase!=='regular')fail('Playoff series must stop after three wins')}
    if(!Array.isArray(g)||g.length!==2||!g.every(x=>Number.isInteger(x)&&x>=0)||g[0]===g[1])fail('Games need two nonnegative, unequal integer scores');
    if(g[0]>g[1])w++;else l++;
   }
   if(m.phase!=='regular'&&Math.max(w,l)!==3)fail('Completed playoff series requires 3 wins');
  }
 }
 return s;
}
export function standings(s){
 const rows=new Map(s.teams.map(t=>[t.id,{...t,w:0,l:0,pf:0,pa:0,nights:0,elo:BASE_ELO,postW:0,postL:0}]));
 const ms=s.matches.filter(m=>m.status==='completed').sort((a,b)=>a.date.localeCompare(b.date)||String(a.time??'').localeCompare(String(b.time??''))||String(a.id).localeCompare(String(b.id)));
 for(const m of ms){
  const a=rows.get(m.home),b=rows.get(m.away);if(!a||!b)continue;
  let wins=0;const games=scoreGames(m);
  if(m.wins){
   const [x,y]=m.wins;wins=x;
   if(m.phase==='regular'){a.w+=x;a.l+=y;b.w+=y;b.l+=x}else{a.postW+=x;a.postL+=y;b.postW+=y;b.postL+=x}
  }
  for(const [x,y] of games){
   const w=+(x>y);wins+=w;
   if(m.phase==='regular'){a.w+=w;a.l+=1-w;b.w+=1-w;b.l+=w;a.pf+=x;a.pa+=y;b.pf+=y;b.pa+=x;}
   else{a.postW+=w;a.postL+=1-w;b.postW+=1-w;b.postL+=w;}
  }
  if(m.phase==='regular'){a.nights++;b.nights++;}
  // One batch update per night; scale down correlated repeated games.
  const change=K*(wins/(m.wins?m.wins[0]+m.wins[1]:games.length)-probability(a.elo,b.elo));a.elo+=change;b.elo-=change;
 }
 return [...rows.values()].map(r=>({...r,gp:r.w+r.l,pct:rate(r.w,r.l),diff:r.pf-r.pa}));
}
export function rank(rows){
 const sorted=[...rows].sort((a,b)=>(b.pct??-1)-(a.pct??-1)||a.id-b.id);
 return sorted.map(r=>({...r,rank:r.pct===null?null:1+sorted.filter(x=>x.pct!==null&&x.pct>r.pct).length}));
}
function rng(seed){let x=seed>>>0;return()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}}
export function forecast(s,division,{iterations=10000,seed=2027}={}){
 if(!Number.isInteger(iterations)||iterations<1)fail('Iterations must be positive');
 const rows=standings(s).filter(t=>t.division===division);
 const spots=s.divisions.find(d=>d.id===division)?.playoffSpots??0;
 const counts=Object.fromEntries(rows.map(t=>[t.id,Array(rows.length).fill(0)]));
 const pending=s.matches.filter(m=>m.phase==='regular'&&['scheduled','postponed'].includes(m.status)&&counts[m.home]&&counts[m.away]);
 const played=rows.some(t=>t.gp);
 if(!s.rules.scheduleComplete){
  if(played)return {mode:'unavailable',reason:'Complete remaining schedule required for reliable placement forecasts.',teams:[],iterations:0};
  return {mode:'baseline',iterations:0,teams:rows.map(t=>({id:t.id,placements:Array(rows.length).fill(1/rows.length),playoff:spots/rows.length,expected:(rows.length+1)/2}))};
 }
 const random=rng(seed);
 for(let n=0;n<iterations;n++){
  const sim=Object.fromEntries(rows.map(t=>[t.id,{w:t.w,l:t.l,elo:t.elo,tie:random(),id:t.id}]));
  for(const m of pending){const a=sim[m.home],b=sim[m.away],p=probability(a.elo,b.elo);
   // Shared nightly form creates modest positive dependence across four games.
   const nightly=Math.max(0,Math.min(1,p+(random()-.5)*.22));
   for(let g=0;g<4;g++){if(random()<nightly){a.w++;b.l++}else{b.w++;a.l++}}
  }
  const order=Object.values(sim).sort((a,b)=>(rate(b.w,b.l)??-1)-(rate(a.w,a.l)??-1)||a.tie-b.tie);
  order.forEach((t,i)=>counts[t.id][i]++);
 }
 return {mode:'simulation',iterations,teams:rows.map(t=>{const placements=counts[t.id].map(x=>x/iterations);return {id:t.id,placements,playoff:placements.slice(0,spots).reduce((a,b)=>a+b,0),expected:placements.reduce((a,p,i)=>a+p*(i+1),0)}})};
}
export function remaining(s,id){return s.matches.filter(m=>m.phase==='regular'&&['scheduled','postponed'].includes(m.status)&&(m.home===id||m.away===id)).length*4;}
export function bounds(s,r){if(!s.rules.scheduleComplete)return null;const n=remaining(s,r.id);return {min:rate(r.w,r.l+n),max:rate(r.w+n,r.l),remaining:n}}
export function snapshot(s,date){return {date,divisions:s.divisions.map(d=>({id:d.id,standings:rank(standings(s).filter(t=>t.division===d.id)),forecast:forecast(s,d.id)}))}}
