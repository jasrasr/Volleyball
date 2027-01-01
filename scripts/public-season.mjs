import {shortName} from '../engine.mjs';
// Explicit allowlist: the public distribution never copies raw roster exports,
// private records or unknown fields. Historical snapshots stay in source only.
export function publicSeason(s){
 const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]));
 return {
  schemaVersion:s.schemaVersion,season:s.season,
  rules:pick(s.rules,['startDate','endMonth','regularGames','ranking','tiebreaker','playoffFraction','playoffWeeks','playoffBestOf','playoffBracket','scheduleComplete']),
  divisions:s.divisions.map(d=>pick(d,['id','playoffSpots'])),
  teams:s.teams.map(t=>({...pick(t,['id','name','division','nameNeedsVerification','captain','captainGender','players']),...(t.captain?{captain:shortName(t.captain)}:{}),...(t.players?{players:t.players.map(x=>({...pick(x,['gender']),name:shortName(x.name)}))}:{})})),
  venues:s.venues.map(v=>pick(v,['name','address','miles','minutes'])),
  matches:s.matches.map(m=>({...pick(m,['id','date','time','venue','home','away','phase','status']),games:(m.games??[]).map(g=>[g[0],g[1]]),...(m.wins?{wins:[m.wins[0],m.wins[1]]}:{})})),
  ...(s.champions?{champions:Object.fromEntries(Object.entries(s.champions).map(([year,c])=>[year,pick(c,['uBB','BB','BB1','BB2','B1','B2','C+','C'])]))}:{}),
  ...(s.history?{history:Object.fromEntries(Object.entries(s.history).map(([year,h])=>[year,{
   updated:h.updated,
   divisions:h.divisions.map(d=>({id:d.id,teams:d.teams.map(t=>({...pick(t,['number','name','wins','losses']),captain:shortName(t.captain)}))})),
   matches:h.matches.map(m=>pick(m,['date','time','venue','home','away','phase','wins']))
  }]))}:{}),
  ...(s.subs?{subs:s.subs.map(p=>({name:shortName(p.name),division:p.division,...pick(p,['gender'])}))}:{}),
  ...(s.announcement?{announcement:s.announcement}:{}),
  snapshots:[]
 };
}
