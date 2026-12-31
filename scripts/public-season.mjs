// Explicit allowlist: the public distribution never copies raw roster exports,
// private records or unknown fields. Historical snapshots stay in source only.
export function publicSeason(s){
 const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]));
 return {
  schemaVersion:s.schemaVersion,season:s.season,featuredTeam:s.featuredTeam,
  rules:pick(s.rules,['startDate','endMonth','regularGames','ranking','tiebreaker','playoffFraction','playoffWeeks','playoffBestOf','playoffBracket','scheduleComplete']),
  divisions:s.divisions.map(d=>pick(d,['id','playoffSpots'])),
  teams:s.teams.map(t=>pick(t,['id','name','division','nameNeedsVerification'])),
  venues:s.venues.map(v=>pick(v,['name','address'])),
  matches:s.matches.map(m=>({...pick(m,['id','date','time','venue','home','away','phase','status']),games:(m.games??[]).map(g=>[g[0],g[1]])})),
  snapshots:[]
 };
}
