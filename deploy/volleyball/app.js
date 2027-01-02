/*
File Name: volleyball/app.js
Author: Jason Lamb (with help from ChatGPT and Claude)
Description: Read-only dashboard interactions
Revision: 1.0.42
Created Date: 2026-12-31
Modified Date: 2027-01-02
Changelog: Rev 1.0.42 - Offer all scheduled start times and allow double-headers.; Rev 1.0.41 - Offer only the three Thursday start times.; Rev 1.0.40 - Show Game 5 only for playoffs.; Rev 1.0.39 - Show games won and lost for each match.; Rev 1.0.38 - Group the scores by game.; Rev 1.0.37 - Highlight game winners.; Rev 1.0.36 - Label score boxes with team numbers.; Rev 1.0.35 - Show Team 1 and Team 2 instead of home and away.; Rev 1.0.34 - Say match instead of fixture.; Rev 1.0.33 - Show update times in the version table.; Rev 1.0.32 - Add the announcement banner.; Rev 1.0.31 - Check for a newer version; show version status on the local Data page.; Rev 1.0.30 - Load the calculations by fingerprinted address.; Rev 1.0.29 - Add the local Publish button.; Rev 1.0.28 - Confirm before removing a sub.; Rev 1.0.27 - Remember the dark mode choice.; Rev 1.0.26 - Add the Preferred priority button.; Rev 1.0.25 - Rank your division level first.; Rev 1.0.24 - Rank free players at your level higher.; Rev 1.0.23 - Note which team rosters are incomplete.; Rev 1.0.22 - Add column filters to the sub finder.; Rev 1.0.21 - Remove straight-line miles.; Rev 1.0.20 - Order other teams by drive time.; Rev 1.0.19 - Show drive minutes and straight-line miles.; Rev 1.0.18 - Order other teams by driving miles to the game.; Rev 1.0.17 - Prefer later games over earlier ones.; Rev 1.0.16 - Default other teams to same location, then closest start time.; Rev 1.0.15 - Show captain gender where there is no roster.; Rev 1.0.14 - Show the captain when a team has no roster.; Rev 1.0.13 - Sortable sub lists; list each player on free teams.; Rev 1.0.12 - Keep the page, division and team across a refresh.; Rev 1.0.11 - Add past champions to history.; Rev 1.0.10 - Show the combined league final in history.; Rev 1.0.9 - Add the 2026 history page, games-won results and later start times.; Rev 1.0.8 - Update the sub finder overlap note.; Rev 1.0.7 - Select team #32 by default.; Rev 1.0.6 - Add captain hover hint to the standings footnote.; Rev 1.0.5 - Show gender as (M) or (F) with a footnote.; Rev 1.0.4 - Show M/F on rosters and subs.; Rev 1.0.3 - Next game countdown, captains, rosters, sub finder and B #1 default division.; Rev 1.0.2 - Add visible column subtitles and accessible descriptions.; Rev 1.0.1 - Remove featured team and explain Elo.; Rev 1.0.0 - Initial public website mirror.
*/
import {validate,standings,rank,forecast,bestOfFive,bounds,snapshot,nextGame,eligibleSubs,subTeams,levels,shortName,rosterOrder,readAddress,writeAddress,sortRows,preferenceKey,filterRows,versionFrom,isNewer,gameWinner,gamesWon} from './engine.js?v=9d7add0a';
const KEY='volleyball-season-2027-v1';
const publicMode=document.documentElement.dataset.mode==='public';
const themeSwitch=document.getElementById('theme');
if(themeSwitch){
 themeSwitch.checked=document.documentElement.dataset.theme==='dark';
 themeSwitch.onchange=()=>{const theme=themeSwitch.checked?'dark':'light';document.documentElement.dataset.theme=theme;try{localStorage.setItem('volleyball-theme',theme)}catch{/* private browsing: the choice lasts until the page closes */}};
}
const base=await fetch('./data/season.json').then(r=>{if(!r.ok)throw new Error('Season data unavailable');return r.json()});
let season=structuredClone(base),loadWarning='';
let localDraft=false;
const draftHeaders={'X-Volleyball-Local':'1','Content-Type':'application/json'};
const draftURL='./__volleyball/draft',publishURL='./__volleyball/publish',statusURL='./__volleyball/status';
const githubPage='https://raw.githubusercontent.com/jasrasr/volleyball/main/deploy/volleyball/index.html';
if(!publicMode){
 try{
  const response=await fetch(draftURL,{headers:draftHeaders,cache:'no-store'});
  if(response.ok&&response.headers.get('content-type')?.includes('application/json')){
   localDraft=true;const {draft}=await response.json();if(draft)season=validate(draft);
  }else if(response.status===404){const saved=localStorage.getItem(KEY);if(saved)season=validate(JSON.parse(saved))}
  else throw Error('Could not load local editor draft');
 }catch{loadWarning='Saved data was invalid or unavailable; using repository data. Verify or export before replacing your draft.'}
}
// Team #32 opens by default; other divisions start on their first team.
function defaultTeam(div){const own=season.teams.filter(t=>t.division===div);return (own.find(t=>t.id===32)??own[0])?.id}
let division=(season.divisions.find(d=>d.id==='B #1')??season.divisions[0]).id, selected=defaultTeam(division), view='standings', editing=null;
const el=id=>document.getElementById(id);
const opened=readAddress(globalThis.location?.hash??'',season,publicMode);
if(opened.view)view=opened.view;
if(opened.division){division=opened.division;selected=opened.team??defaultTeam(division)}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=x=>x===null||x===undefined?'—':(100*x).toFixed(x===0||x===1?0:1).replace(/\.0$/,'')+'%';
const team=id=>season.teams.find(t=>t.id===Number(id));
const label=id=>{let t=team(id);return t?'#'+t.id+' '+t.name:'Unknown team'};
const options=(values,selected)=>values.map(([v,l])=>'<option value="'+esc(v)+'" '+(String(v)===String(selected)?'selected':'')+'>'+esc(l)+'</option>').join('');
async function save(next){if(publicMode)throw Error('Public dashboard is read-only');validate(next);if(localDraft){const res=await fetch(draftURL,{method:'PUT',headers:draftHeaders,body:JSON.stringify(next)});if(!res.ok)throw Error('Could not save local draft');}else localStorage.setItem(KEY,JSON.stringify(next));season=next;render()}
async function showStatus(){
 const target=el('version-status');target.innerHTML='<p class="mini">Checking versions…</p>';
 try{
  const r=await fetch(statusURL,{headers:draftHeaders,cache:'no-store'}),s=await r.json();
  if(!r.ok)throw Error(s.error??'Status check failed');
  const when=t=>t?new Date(t).toLocaleString([], {month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):'—';
  const row=(name,version,updated,state)=>'<tr><td>'+name+'</td><td>'+esc(version?'v'+version:'—')+'</td><td>'+esc(when(updated))+'</td><td>'+esc(state)+'</td></tr>';
  target.innerHTML='<div class="table-scroll"><table><thead><tr><th>Where</th><th>Version</th><th>Updated</th><th>Compared with this computer</th></tr></thead><tbody>'+row('This computer',s.local,s.updated,'—')+row('GitHub',s.github.version,s.github.updated,s.github.state)+row('Live site',s.live.version,s.live.updated,s.live.state)+'</tbody></table></div><p class="mini">Updated means: last build on this computer, last commit on GitHub, last upload to the live site.</p>';
 }catch(err){target.innerHTML='<p class="mini">'+esc(err.message)+'</p>'}
}
// Public site only: tell visitors when GitHub holds a newer release than this page.
async function checkForUpdate(){
 try{
  const mine=versionFrom(document.querySelector?.('footer')?.textContent),r=await fetch(githubPage,{cache:'no-store'});
  if(!r.ok)return;
  const latest=versionFrom(await r.text());
  if(!isNewer(latest,mine))return;
  const alert=el('update-alert');alert.textContent='A newer version (v'+latest+') of this page is on the way.';alert.classList.remove('hidden');
 }catch{/* offline or blocked: show nothing */}
}
async function publishSite(){
 const button=el('publish'),message=el('publish-message');
 const post=async token=>{const r=await fetch(publishURL,{method:'POST',headers:draftHeaders,body:JSON.stringify({token})});const body=await r.json();if(!r.ok)throw Error(body.error??'Publish failed');return body};
 button.disabled=true;message.textContent='Checking your changes…';
 try{
  const plan=await post(null);
  if(plan.problems.length)throw Error(plan.problems.join(' '));
  const listed=plan.changes.slice(0,25).join('\n')+(plan.changes.length>25?'\n…and '+(plan.changes.length-25)+' more':'');
  if(!confirm('Publish to '+plan.target+'?\n\n'+(listed||'No data changes. The site files will be rebuilt and uploaded again.')+'\n\nThis replaces: '+plan.files.join(', '))){message.textContent='Publish cancelled.';return}
  message.textContent='Publishing… this can take a minute.';
  const done=await post(plan.token);
  alert('Published version '+done.version+' to '+done.target);location.reload();
 }catch(err){message.textContent=err.message}finally{button.disabled=false}
}
function report(err,id='data-message'){const target=el(id);if(target)target.textContent=err.message;else alert(err.message)}
function download(name,data){const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}
function captainTip(id){const c=team(id)?.captain;return c?'Captain: '+c:''}
function teamName(id,text){const tip=captainTip(id);return tip?'<span title="'+esc(tip)+'">'+esc(text)+'</span>':esc(text)}
const genderTag=g=>g?'('+g+')':'(?)';
const GENDER_NOTE='<p class="mini">(M) Male · (F) Female</p>';
const ROSTER_NOTE='Teams from churches other than Grace are not fully listed because their players are not known; only the captain is shown.';
function rosterPanel(id){
 const t=team(id),players=rosterOrder(t);
 return '<section class="panel"><h2>'+esc(label(id))+' — Roster</h2>'+(players.length?'<ul class="roster">'+players.map(p=>'<li'+(p.name===t.captain?' class="captain"':'')+'>'+esc(p.name)+' <span class="gender">'+esc(genderTag(p.gender))+'</span>'+(p.name===t.captain?' (captain)':'')+'</li>').join('')+'</ul>'+GENDER_NOTE:'<p>'+(t?.captain?'Captain: <span class="captain">'+esc(t.captain)+' '+esc(genderTag(t.captainGender))+'</span>. ':'')+'No roster listed for this team.</p><p class="mini">'+ROSTER_NOTE+'</p>')+'</section>';
}
function metric(title,value,note){return '<div class="metric"><small>'+esc(title)+'</small><strong>'+esc(value)+'</strong>'+(note?'<span>'+esc(note)+'</span>':'')+'</div>'}
function gameNight(month){
 const g=nextGame(season.rules.startDate,season.rules.endMonth);
 const text=g.date?new Date(g.date+'T00:00:00Z').toLocaleDateString('en-US',{month,day:'numeric',timeZone:'UTC'}):'—';
 const countdown=g.label!=='Next game'?'':g.days===0?'Tonight':g.days===1?'Tomorrow':'In '+g.days+' days';
 return {label:g.label,text,countdown};
}
function forecastPanel(f,rows){let chosen=rows.find(r=>r.id===selected)??rows[0];let result=f.teams.find(t=>t.id===chosen?.id);return '<section class="panel"><h2>'+esc(chosen?.name)+' (#'+chosen?.id+') — Season forecast</h2>'+(!result?'<div class="info">'+esc(f.reason)+'</div>':'<span class="status">'+(f.mode==='baseline'?'Preseason baseline':'10,000 simulations')+'</span><p>'+ (f.mode==='baseline'?'Equal starting probabilities; no matches played and schedule pending.':'Projected regular-season placement. Ties are randomized until official rules are confirmed.')+'</p><div class="subrow"><strong>Final position</strong><strong>Probability</strong></div>'+result.placements.map((p,i)=>'<div class="forecast-row"><strong>'+(i+1)+'</strong><div class="track"><div class="bar" style="width:'+p*100+'%"></div></div><span>'+pct(p)+'</span></div>').join('')+'<p><strong>Playoff qualification: '+pct(result.playoff)+'</strong> · Expected finish: '+result.expected.toFixed(1)+'</p>')+'</section>'}
function columnHead(label,subtitle,description,numeric=false){return '<th scope="col"'+(numeric?' class="num"':'')+' title="'+esc(description)+'">'+esc(label)+'<span class="col-subtitle">'+esc(subtitle)+'</span></th>'}
const standingsHead=[
 ['Rank','Division position','Official position by regular-season game winning percentage; ties share rank pending tiebreaker.'],
 ['Team','Number & name','League team number and name.'],
 ['GP','Games played','Completed regular-season individual games (wins + losses).',true],
 ['W','Games won','Regular-season individual games won.',true],
 ['L','Games lost','Regular-season individual games lost.',true],
 ['Win %','Win rate','Regular-season wins divided by games played; unavailable before any games.',true],
 ['Elo','Strength rating','Predictive team strength, starting at 1,500; not used for official standings.',true],
 ['Playoff','Qualify chance','Estimated probability of finishing in the qualifying half of the division.',true]
].map(c=>columnHead(...c)).join('');
const fixtureHead=[
 ['Date','Game night','Scheduled date and start time.'],
 ['Teams','Opponents','The two teams playing each other.'],
 ['Phase','Season stage','Regular season, semifinal or final.'],
 ['Status','Match state','Scheduled, completed, postponed or cancelled.'],
 ['Results','Game scores','Individual game scores, in the same order as the teams; unavailable until completed.']
].map(c=>columnHead(...c)).join('');
function table(rows,f){return '<div class="table-scroll"><table><thead><tr>'+standingsHead+'</tr></thead><tbody>'+rows.map(r=>'<tr tabindex="0" data-team="'+r.id+'" aria-label="Forecast for '+esc(r.name)+(r.captain?', captain '+esc(r.captain):'')+'" class="'+(r.id===selected?'selected':'')+'"><td>'+(r.rank??'—')+'</td><td>'+teamName(r.id,'#'+r.id+' '+r.name)+'</td><td class="num">'+r.gp+'</td><td class="num">'+r.w+'</td><td class="num">'+r.l+'</td><td class="num">'+pct(r.pct)+'</td><td class="num">'+Math.round(r.elo)+'</td><td class="num">'+pct(f.teams.find(t=>t.id===r.id)?.playoff)+'</td></tr>').join('')+'</tbody></table></div>'}
const TIMES=Object.fromEntries(['18:30','19:00','19:50','20:15','20:30','21:10','21:35','21:40'].map(t=>{const [h,m]=t.split(':').map(Number);return [t,(h-12)+':'+String(m).padStart(2,'0')+' PM']}));
const PHASES={regular:'Regular',semifinal:'Playoff',final:'Final'};
function championsPanel(){
 const all=base.champions??{},years=Object.keys(all).sort().reverse();
 if(!years.length)return '';
 const rows=['uBB','BB','BB1','BB2','B1','B2','C+','C'].map(d=>'<tr><td>'+esc(d)+'</td>'+years.map(y=>'<td>'+esc(all[y][d]??'—')+'</td>').join('')+'</tr>').join('');
 return '<section class="panel"><h2>Past champions</h2><div class="table-scroll"><table><thead><tr><th>Division</th>'+years.map(y=>'<th>'+esc(y)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div><p class="mini">Source: <a href="https://gracecma.org/volleyball" rel="noopener">gracecma.org/volleyball</a>. Divisions have changed between years.</p></section>';
}
// History comes from the published data, so an older local draft cannot hide it.
function historyView(){
 const year=Object.keys(base.history??{}).sort().at(-1),h=base.history?.[year];
 const d=h?.divisions.find(x=>x.id===division);
 if(!d)return '<section class="panel"><p>No earlier season is recorded for this division.</p></section>';
 const names=new Map(h.divisions.flatMap(x=>x.teams).map(t=>[t.number,t.name])),numbers=new Set(d.teams.map(t=>t.number));
 const name=n=>'#'+n+' '+(names.get(n)??'Unknown team');
 const games=h.matches.filter(m=>numbers.has(m.home)||numbers.has(m.away));
 const final=games.filter(m=>m.phase!=='regular'&&numbers.has(m.home)&&numbers.has(m.away)).at(-1);
 const champion=final?(final.wins[0]>final.wins[1]?final.home:final.away):null;
 // A playoff game against another division is the combined league final (BB or B).
 const league=games.filter(m=>m.phase!=='regular'&&numbers.has(m.home)!==numbers.has(m.away)).at(-1);
 let leagueLine='';
 if(league){const [win,lose]=league.wins[0]>league.wins[1]?[league.home,league.away]:[league.away,league.home],[hi,lo]=[...league.wins].sort((x,y)=>y-x);leagueLine='<p><strong>'+esc(division.split(' ')[0])+' league final:</strong> '+esc(name(win))+' beat '+esc(name(lose))+' '+hi+'–'+lo+'</p>'}
 const standing=d.teams.map((t,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(name(t.number))+(t.number===champion?' 🏆':'')+'</td><td class="captain">'+esc(t.captain)+'</td><td class="num">'+t.wins+'</td><td class="num">'+t.losses+'</td><td class="num">'+pct(t.wins+t.losses?t.wins/(t.wins+t.losses):null)+'</td></tr>').join('');
 const results=games.map(m=>'<tr><td>'+esc(m.date)+' '+esc(TIMES[m.time]??'')+'</td><td>'+esc(name(m.home))+' vs '+esc(name(m.away))+'</td><td>'+esc(m.venue)+'</td><td>'+esc(m.phase!=='regular'&&numbers.has(m.home)!==numbers.has(m.away)?'League final':PHASES[m.phase])+'</td><td class="num">'+m.wins[0]+'–'+m.wins[1]+'</td></tr>').join('');
 return '<section class="panel"><h2>'+esc(year)+' final standings — Division '+esc(division)+'</h2>'+(champion?'<p><strong>🏆 Playoff champion: '+esc(name(champion))+'</strong></p>':'')+leagueLine+'<div class="table-scroll"><table><thead><tr><th>Rank</th><th>Team</th><th>Captain</th><th class="num">W</th><th class="num">L</th><th class="num">Win %</th></tr></thead><tbody>'+standing+'</tbody></table></div><p class="mini">Team numbers and rosters differ from this season. Earlier results do not affect current ratings or forecasts.</p></section><section class="panel"><h2>'+esc(year)+' results</h2><div class="table-scroll"><table><thead><tr><th>Date</th><th>Teams</th><th>Location</th><th>Stage</th><th class="num">Games won</th></tr></thead><tbody>'+results+'</tbody></table></div></section>';
}
function upcoming(id){
 const now=new Date(),today=[now.getFullYear(),now.getMonth()+1,now.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
 return season.matches.filter(m=>m.status==='scheduled'&&m.date>=today&&(m.home===id||m.away===id)).sort((a,b)=>a.date.localeCompare(b.date)||String(a.time??'').localeCompare(String(b.time??'')))[0];
}
// Other teams open sorted by "That night": same location, then games later than yours before earlier ones, nearest first.
const PREFERRED={column:4,direction:1};
const sorts={others:{...PREFERRED}};

const filters={subs:{},others:{}},tables={};
const bodyHTML=rows=>rows.map(r=>'<tr>'+r.cells.join('')+'</tr>').join('');
const countText=(shown,all)=>'Showing '+shown+' of '+all;
function sortableTable(id,heads,rows){
 const sort=sorts[id],sorted=sort?sortRows(rows,sort.column,sort.direction):rows,f=filters[id];
 const control=(h,i)=>{
  if(!i)return '<input type="search" data-filter="'+id+'" data-column="0" aria-label="Filter '+esc(h)+'" placeholder="Filter" value="'+esc(f[0]??'')+'">';
  const values=[...new Set(sortRows(rows,i,1).map(r=>r.values[i]))];
  if(!values.includes(f[i]))delete f[i];
  return '<select data-filter="'+id+'" data-column="'+i+'" aria-label="Filter '+esc(h)+'">'+options([['','All'],...values.map(v=>[v,v])],f[i]??'')+'</select>';
 };
 const head=heads.map((h,i)=>{const on=sort?.column===i;return '<th scope="col" aria-sort="'+(on?(sort.direction>0?'ascending':'descending'):'none')+'"><button type="button" class="sort" data-sort="'+id+'" data-column="'+i+'">'+esc(h)+' <span aria-hidden="true">'+(on?(sort.direction>0?'▲':'▼'):'↕')+'</span></button>'+control(h,i)+'</th>'}).join('');
 tables[id]=sorted;
 const preferred=id==='others'?'<button type="button" class="preferred'+(sort.column===PREFERRED.column&&sort.direction===PREFERRED.direction?' primary':'')+'" data-preferred aria-pressed="'+(sort.column===PREFERRED.column&&sort.direction===PREFERRED.direction)+'">Preferred priority</button> ':'';
 const shown=filterRows(sorted,f);
 return '<p class="mini">'+preferred+'<span id="'+id+'-count" role="status">'+countText(shown.length,rows.length)+'</span> · <button type="button" class="sort" data-clear="'+id+'">Clear filters</button></p><div class="table-scroll"><table><thead><tr>'+head+'</tr></thead><tbody id="'+id+'-body">'+bodyHTML(shown)+'</tbody></table></div>';
}
function subsView(rows){
 const subs=eligibleSubs(season,selected),game=upcoming(selected),found=game?subTeams(season,selected,game):[];
 const when=m=>(TIMES[m.time]??'Time TBD')+(m.venue?' · '+m.venue:'');
 const order=levels(season),rank=d=>Math.max(...d.split('/').map(x=>order.indexOf(x.replace(/ #\d+$/,''))));
 const cell=(text,css)=>'<td'+(css?' class="'+css+'"':'')+'>'+esc(text)+'</td>';
 const list=subs.length?sortableTable('subs',['Name','M/F','Division'],subs.map(p=>({keys:[p.name,p.gender??'?',rank(p.division)],values:[p.name,genderTag(p.gender),p.division],cells:[cell(p.name),cell(genderTag(p.gender)),cell(p.division)]})))+GENDER_NOTE:'<p>No subs listed for this division or lower yet.</p>';
 // Distances come from the published data so an older local draft cannot hide them.
 const published=name=>base.venues.find(v=>v.name===name);
 const level=t=>order.indexOf(t.division.replace(/ #\d+$/,''));
 const players=found.flatMap(x=>{
  const from=x.fixture&&!x.sameVenue?published(x.fixture.venue):undefined,miles=from?.miles?.[game.venue];
  const trip=miles===undefined?'':' · '+miles+' mi, ~'+from.minutes?.[game.venue]+' min';
  const night=x.fixture?when(x.fixture)+(x.sameVenue?' (same location)':trip):'Not playing';
  const nightKey=preferenceKey(game,x.fixture,x.sameVenue,from?.minutes?.[game.venue],level(x.team)-level(team(selected)));
  const roster=rosterOrder(x.team);
  return (roster.length?roster:[{name:x.team.captain??'No roster listed',gender:x.team.captainGender}]).map(p=>{const captain=p.name===x.team.captain,known=roster.length||captain;return {keys:[p.name,p.gender??'Z',x.team.id,order.indexOf(x.team.division.replace(/ #\d+$/,'')),nightKey],values:[p.name+(captain?' (captain)':''),known?genderTag(p.gender):'—',label(x.team.id),x.team.division,night],cells:[cell(p.name+(captain?' (captain)':''),captain?'captain':''),cell(known?genderTag(p.gender):'—'),cell(label(x.team.id)),cell(x.team.division),cell(night)]}});
 });
 let teams;
 if(!game)teams='<p>Waiting on the schedule: this team has no upcoming game posted.</p>';
 else if(!game.time)teams='<p>The time of the next game is not set, so free teams cannot be worked out.</p>';
 else teams='<p>Next game: <strong>'+esc(game.date)+'</strong> · '+esc(when(game))+'</p>'+(players.length?sortableTable('others',['Player','M/F','Team','Division','That night'],players)+GENDER_NOTE:'<p>No eligible team is known to be free.</p>');
 return '<section class="panel"><label>Team needing a sub <select id="sub-team">'+options(rows.map(t=>[t.id,label(t.id)]),selected)+'</select></label><h2>Sub list</h2>'+list+'</section><section class="panel"><h2>Players from other teams</h2>'+teams+'<p class="mini">Same division or lower, and not playing at an overlapping time. Your division level is listed first, then lower levels. Within a level: same location, then the shortest drive time to your game, then later start times before earlier ones. Players not playing that night come right after same location at your level, and last at lower levels. Each trip shows driving miles and estimated minutes without traffic; the order uses drive time. Click a column heading to sort; click Preferred priority to return to this order. Use the boxes under the headings to filter.</p><p class="mini">'+ROSTER_NOTE+'</p></section>'+rosterPanel(selected);
}
function subsEditor(){
 return '<section class="panel"><h2>Sub list</h2><p>Names only; do not enter contact details. Last names are shortened to an initial. These names are published on the public dashboard.</p><form id="add-sub" class="data-row"><input name="name" required maxlength="100" placeholder="Sub name" aria-label="Sub name"><select name="gender" aria-label="Sub gender" required>'+options([['','M/F'],['M','M'],['F','F']],'')+'</select><select name="division" aria-label="Sub division">'+options(levels(season).map(x=>[x,x]),levels(season).find(x=>division.startsWith(x+' ')||division===x))+'</select><button class="primary">Add sub</button></form>'+(season.subs??[]).map((p,i)=>'<p>'+esc(p.name)+' ('+esc(p.gender??'?')+') — '+esc(p.division)+' <button data-remove-sub="'+i+'">Remove</button></p>').join('')+'</section>';
}
function render(){
 const all=standings(season),rows=rank(all.filter(t=>t.division===division)),d=season.divisions.find(x=>x.id===division),f=forecast(season,division);
 if(!rows.some(r=>r.id===selected))selected=rows[0]?.id;
 el('division').innerHTML=options(season.divisions.map(d=>[d.id,'Division '+d.id]),division);
 const banner=el('announcement');banner.textContent=season.announcement??'';banner.hidden=!season.announcement;el('page-title').textContent=({standings:'Division '+division,forecasts:'Forecasts — '+division,schedule:'Schedule & results',subs:'Find a sub',history:'History',data:'Season data'})[view];
 document.querySelectorAll('nav button').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-current',b.dataset.view===view?'page':'false')});
 const short=gameNight('short'),long=gameNight('long');
 el('metrics').innerHTML=metric('Teams',rows.length)+metric('Playoff spots',d.playoffSpots)+metric(short.label,short.text,short.countdown)+metric('Games played',rows.reduce((a,r)=>a+r.gp,0)/2);
 let html='';
 if(view==='standings')html='<div class="split"><section class="panel"><h2>Standings — Division '+esc(division)+'</h2>'+table(rows,f)+'<p class="mini">Hover on TEAM to see Captain. Ranks use individual game win percentage. Equal percentages share rank until the official tiebreaker is known. Select a team to see its forecast and roster.</p><p class="mini"><strong>Elo:</strong> A predictive team strength rating. All teams start at 1,500; results versus stronger or weaker opponents adjust the rating. Elo is used for forecasts, not official standings.</p></section>'+forecastPanel(f,rows)+'</div>'+rosterPanel(selected)+'<section class="panel bottom"><div class="date"><small>'+esc(long.label)+'</small><strong>'+esc(long.text)+'</strong>'+(long.countdown?'<p>'+esc(long.countdown)+'</p>':'')+'</div><div><small>Schedule</small><strong>'+(season.rules.scheduleComplete?'Confirmed':'Pending')+'</strong><p>'+(season.rules.scheduleComplete?'Remaining matches are used for forecasting.':'Complete regular-season schedule and tiebreakers are awaiting confirmation.')+'</p></div></section>';
 if(view==='forecasts'){
  let r=rows.find(t=>t.id===selected),b=bounds(season,r);
  html='<div class="split">'+forecastPanel(f,rows)+'<section class="panel"><h2>All teams — playoff forecast</h2>'+table(rows,f)+'<p class="mini"><strong>Elo:</strong> Predictive team strength, starting at 1,500. Not used to rank official standings.</p><h2>Possible winning percentage</h2><p>'+(b?'Minimum '+pct(b.min)+' · Maximum '+pct(b.max)+' · '+b.remaining+' remaining games':'Awaiting complete schedule.')+'</p><h2>Best-of-five probability</h2><label>Individual game chance <input type="range" min="0" max="100" value="50" id="series-slider"></label><p id="series-output"></p><p>Independent-game series model; exact championship chances await playoff bracket rules.</p></section></div>'+rosterPanel(selected);
 }
 if(view==='schedule'){
  const matches=season.matches.filter(m=>team(m.home)?.division===division);
  html='<section class="panel"><h2>Division '+esc(division)+' matches</h2>'+(matches.length?'<div class="table-scroll"><table id="fixture-list"><thead><tr>'+fixtureHead+''+(publicMode?'':'<th>Action</th>')+'</tr></thead><tbody>'+matches.map(m=>'<tr><td>'+esc(m.date)+' '+esc(m.time??'')+'</td><td>'+teamName(m.home,label(m.home))+' vs '+teamName(m.away,label(m.away))+'</td><td>'+esc(m.phase)+'</td><td>'+esc(m.status)+'</td><td>'+resultCell(m)+'</td>'+(publicMode?'':'<td><button data-edit="'+esc(m.id)+'">Edit</button></td>')+'</tr>').join('')+'</tbody></table></div>':'<p>No matches posted.'+(publicMode?' Check back once the schedule is available.':' Add confirmed matches below or import season JSON from Data.')+'</p>')+'</section>'+(publicMode?'':fixtureForm(rows));
 }
 if(view==='subs')html=subsView(rows);
 if(view==='history')html=historyView()+championsPanel();
 if(view==='data'){
  html='<section class="panel"><h2>League data</h2><p>54 teams · 7 divisions · 6 venues · 27 provisional playoff spots. Source roster contains private contacts; no contact information is included in this project. Team labels transcribed from the screenshot need confirmation.</p><p class="info">Changes are stored locally (in your local draft when using the launcher, or this browser otherwise). '+(localDraft?'Publish saves them, rebuilds the site and uploads it to jasr.me/volleyball/.':'Export JSON and commit it to data/season.json to publish verified updates.')+'</p><label><input id="complete" type="checkbox" '+(season.rules.scheduleComplete?'checked':'')+'> Complete regular-season schedule verified</label><form id="announce" class="data-row"><input name="text" maxlength="200" placeholder="Announcement banner (public), e.g. No games Jan 14" aria-label="Announcement banner" value="'+esc(season.announcement??'')+'"><button class="primary">Save banner</button><button type="button" id="clear-banner">Clear</button></form>'+(localDraft?'<div class="actions"><button class="primary" id="publish">Publish to jasr.me</button></div><p id="publish-message" class="message" role="status"></p><div id="version-status" role="status"></div>':'')+'<div class="actions"><button class="primary" id="export">Export season JSON</button><button id="snap">Save dated snapshot</button><button id="import">Import JSON</button><input id="file" type="file" accept=".json,application/json" hidden><button id="reset" class="danger">Reset local changes</button></div><p id="data-message" class="message">'+esc(loadWarning)+'</p><h3>Saved snapshots ('+season.snapshots.length+')</h3><div class="table-scroll"><table><thead><tr><th>Date</th><th>Action</th></tr></thead><tbody>'+season.snapshots.map((s,i)=>'<tr><td>'+esc(s.date)+'</td><td><button data-snapshot="'+i+'">Download</button></td></tr>').join('')+'</tbody></table></div></section><section class="panel"><h2>Team labels</h2><p>Select a team, then enter its verified published name and captain. Captain names are published on the public dashboard.</p><form id="rename" class="data-row"><select name="team">'+options(rows.map(r=>[r.id,label(r.id)]),selected)+'</select><input name="name" required maxlength="100" placeholder="Confirmed team name" aria-label="Team name" value="'+esc(team(selected)?.name)+'"><input name="captain" maxlength="100" placeholder="Team captain (optional)" aria-label="Team captain" value="'+esc(team(selected)?.captain)+'"><button class="primary">Save team</button></form></section>'+subsEditor()+'<section class="panel"><h2>Venues</h2>'+season.venues.map(v=>'<p><strong>'+esc(v.name)+'</strong> — '+esc(v.address)+'</p>').join('')+'</section><section class="panel"><h2>Rules</h2><p>Thursday evenings · Four games against one opponent · Standings by game win percentage · Top half advances · Best-of-five single elimination · last two weeks reserved for playoffs.</p><p>Official tiebreakers and bracket seeding still pending. Simulated ties are randomized, not official. Bye weeks need no match; canceled matches are excluded; postponed matches remain pending.</p></section>';
 }
 el('content').innerHTML=html;
 globalThis.history?.replaceState(null,'',writeAddress({view,division,team:selected}));
 wire();
}
// The winning score in each game is highlighted; it is listed in the same order as the teams.
function gameScore(g){
 const w=gameWinner(g[0],g[1]),part=(points,side)=>w===side?'<strong class="won-score">'+esc(points)+'</strong>':esc(points);
 return part(g[0],'home')+'–'+part(g[1],'away');
}
// "#32 won 3–1", or "Split 2–2" when neither team took more games.
function matchResult(home,away,[h,a]){
 if(!h&&!a)return '';
 return h===a?'Split '+h+'–'+a:'#'+(h>a?home:away)+' won '+Math.max(h,a)+'–'+Math.min(h,a);
}
// Games won and lost for each team, then each game's score.
function resultCell(m){
 const won=m.wins??gamesWon(m.games),summary=matchResult(m.home,m.away,won);
 if(!summary)return '—';
 return '<strong>'+esc(summary)+'</strong>'+(m.wins?'':'<br>'+m.games.map(gameScore).join(', '));
}
// The usual Thursday start times, plus any other time the schedule uses (two sites start later).
const matchTimes=()=>[...new Set(['18:30','19:50','21:10',...season.matches.map(m=>m.time)])].filter(t=>TIMES[t]).sort();
function fixtureForm(rows){
 let m=season.matches.find(x=>x.id===editing)||{id:'',date:'2027-01-07',time:'18:30',home:selected,away:rows.find(x=>x.id!==selected)?.id,phase:'regular',status:'scheduled',games:[]};
 let opts=rows.map(t=>[t.id,label(t.id)]);
 return '<section class="panel"><h2>'+(editing?'Edit match':'Add match / result')+'</h2><form id="fixture"><div class="form-grid"><label>Date<input name="date" type="date" required value="'+esc(m.date)+'"></label><label>Time<select name="time">'+options([...matchTimes().map(t=>[t,TIMES[t]]),['','TBD']],m.time)+'</select></label><label>Team 1<select name="home">'+options(opts,m.home)+'</select></label><label>Team 2<select name="away">'+options(opts,m.away)+'</select></label><label>Venue<select name="venue">'+options([['','TBD'],...season.venues.map(v=>[v.name,v.name])],m.venue??'')+'</select></label><label>Phase<select name="phase">'+options([['regular','Regular'],['semifinal','Semifinal'],['final','Final']],m.phase)+'</select></label><label>Status<select name="status">'+options(['scheduled','completed','postponed','cancelled'].map(x=>[x,x]),m.status)+'</select></label></div><div id="scores"><p>Enter four game scores for a regular match, or three to five for a semifinal or final (leave unused games blank). Games are to 25, win by 2, no cap; a game cut short for time is entered as it ended.</p><div class="score-grid">'+Array.from({length:5},(_,i)=>'<fieldset data-game="'+(i+1)+'"><legend>Game '+(i+1)+'</legend><label><span>#<span data-side="home">'+esc(m.home)+'</span></span><input type="number" min="0" step="1" name="h'+i+'" value="'+esc(m.games[i]?.[0]??'')+'"></label><label><span>#<span data-side="away">'+esc(m.away)+'</span></span><input type="number" min="0" step="1" name="a'+i+'" value="'+esc(m.games[i]?.[1]??'')+'"></label></fieldset>').join('')+'</div><p id="tally" class="info hidden" role="status"></p></div><div class="actions"><button type="submit" class="primary">Save match</button>'+(editing?'<button type="button" id="cancel-edit">Cancel edit</button>':'')+'</div><p id="form-error" class="error" role="alert"></p></form></section>';
}
function wire(){
 document.querySelectorAll('[data-team]').forEach(tr=>{const activate=()=>{selected=Number(tr.dataset.team);render()};tr.onclick=activate;tr.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate()}}});
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{editing=b.dataset.edit;render()});
 const slider=el('series-slider');if(slider){let update=()=>{const p=Number(slider.value)/100;el('series-output').textContent='Game chance '+pct(p)+' · Series win '+pct(bestOfFive(p))+' · Four-game expected wins '+(4*p).toFixed(2)};slider.oninput=update;update()}
 const form=el('fixture');if(form){
  const games=()=>form.elements.phase.value==='regular'?4:5;
  const sync=()=>{el('scores').classList.toggle('hidden',form.elements.status.value!=='completed');form.querySelector('[data-game="5"]').classList.toggle('hidden',games()===4)};form.elements.status.onchange=sync;sync();
  const mark=()=>{for(let i=0;i<5;i++){const a=form.elements['h'+i],b=form.elements['a'+i],w=gameWinner(a.value,b.value);a.parentElement.classList.toggle('won',w==='home');b.parentElement.classList.toggle('won',w==='away')}
   const [h,a]=gamesWon([0,1,2,3,4].slice(0,games()).map(i=>[form.elements['h'+i].value,form.elements['a'+i].value])),home=form.elements.home.value,away=form.elements.away.value,result=matchResult(home,away,[h,a]),tally=el('tally');
   tally.textContent=result?result+'. Games won–lost: #'+home+' '+h+'–'+a+', #'+away+' '+a+'–'+h+'.':'';tally.classList.toggle('hidden',!result)};
  form.oninput=mark;form.elements.phase.onchange=()=>{sync();mark()};mark();
  for(const side of ['home','away'])form.elements[side].onchange=()=>form.querySelectorAll('[data-side='+side+']').forEach(n=>{n.textContent=form.elements[side].value});
  form.onsubmit=async e=>{e.preventDefault();try{const v=new FormData(form),gameArray=[];if(v.get('status')==='completed'){for(let i=0;i<games();i++){let a=v.get('h'+i),b=v.get('a'+i);if(a===''&&b==='')continue;if(a===''||b==='')throw Error('Enter both scores for each played game');if(i!==gameArray.length)throw Error('Do not skip a game');gameArray.push([Number(a),Number(b)])}}let m={id:editing??crypto.randomUUID(),date:v.get('date'),time:v.get('time'),venue:v.get('venue'),home:Number(v.get('home')),away:Number(v.get('away')),phase:v.get('phase'),status:v.get('status'),games:gameArray},next=structuredClone(season);
    // An imported games-won result survives an edit that adds no point scores.
    const previous=season.matches.find(x=>x.id===m.id);if(previous?.wins&&m.status==='completed'&&!gameArray.length)m.wins=previous.wins;if(next.matches.some(x=>x.id!==m.id&&x.date===m.date&&x.time===m.time&&x.phase===m.phase&&(x.home===m.home||x.away===m.home||x.home===m.away||x.away===m.away)&&x.status!=='cancelled'&&m.status!=='cancelled'&&m.phase==='regular'))throw Error('A team already has a regular match at that time');next.matches=next.matches.filter(x=>x.id!==m.id);next.matches.push(m);validate(next);editing=null;await save(next)}catch(err){report(err,'form-error')}};
  if(el('cancel-edit'))el('cancel-edit').onclick=()=>{editing=null;render()};
 }
 document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{const {sort:id,column}=b.dataset,c=Number(column);sorts[id]={column:c,direction:sorts[id]?.column===c?-sorts[id].direction:1};render();[...document.querySelectorAll('[data-sort]')].find(x=>x.dataset.sort===id&&x.dataset.column===column)?.focus()});
 document.querySelectorAll('[data-filter]').forEach(c=>c.oninput=()=>{const {filter:id,column}=c.dataset;filters[id][column]=c.value;const shown=filterRows(tables[id],filters[id]);el(id+'-body').innerHTML=bodyHTML(shown);el(id+'-count').textContent=countText(shown.length,tables[id].length)});
 document.querySelectorAll('[data-preferred]').forEach(b=>b.onclick=()=>{sorts.others={...PREFERRED};render();document.querySelector?.('[data-preferred]')?.focus()});
 document.querySelectorAll('[data-clear]').forEach(b=>b.onclick=()=>{filters[b.dataset.clear]={};render()});
 const subTeam=el('sub-team');if(subTeam)subTeam.onchange=()=>{selected=Number(subTeam.value);filters.subs={};filters.others={};render()};
 if(el('export')){
  el('add-sub').onsubmit=async e=>{e.preventDefault();const v=new FormData(e.target),next=structuredClone(season);next.subs=[...(next.subs??[]),{name:shortName(v.get('name')),division:v.get('division'),gender:v.get('gender')}];try{await save(next)}catch(err){report(err)}};
  document.querySelectorAll('[data-remove-sub]').forEach(b=>b.onclick=async()=>{const i=Number(b.dataset.removeSub),sub=season.subs[i];if(!confirm('Remove '+sub.name+' ('+sub.division+') from the sub list?'))return;const next=structuredClone(season);next.subs.splice(i,1);try{await save(next)}catch(err){report(err)}});
  const publishButton=el('publish');if(publishButton){publishButton.onclick=publishSite;showStatus()}
  const announce=el('announce');if(announce){const put=async text=>{try{await save({...structuredClone(season),announcement:text})}catch(err){report(err)}};announce.onsubmit=e=>{e.preventDefault();return put(String(new FormData(e.target).get('text')).trim())};el('clear-banner').onclick=()=>put('')}
  el('export').onclick=()=>download('season.json',{...season,history:season.history??base.history,venues:season.venues.map(v=>({...v,...base.venues.find(b=>b.name===v.name)}))});
  el('complete').onchange=async e=>{let next=structuredClone(season);next.rules.scheduleComplete=e.target.checked;try{await save(next)}catch(err){e.target.checked=season.rules.scheduleComplete;report(err)}};
  el('snap').onclick=async()=>{let next=structuredClone(season);next.snapshots.push(snapshot(season,new Date().toISOString()));try{await save(next)}catch(err){report(err)}};
  document.querySelectorAll('[data-snapshot]').forEach(b=>b.onclick=()=>download('snapshot-'+b.dataset.snapshot+'.json',season.snapshots[Number(b.dataset.snapshot)]));
  el('import').onclick=()=>el('file').click();
  el('file').onchange=async e=>{try{let file=e.target.files[0];if(!file)return;let parsed=validate(JSON.parse(await file.text()));if(!Array.isArray(parsed.snapshots)||!Array.isArray(parsed.venues)||!parsed.rules)throw Error('Missing season metadata');if(confirm('Replace local season data with this file?'))await save(parsed)}catch(err){el('data-message').textContent=err.message}};
  el('reset').onclick=async()=>{if(confirm('Discard local edits and reload the committed season data?')){try{if(localDraft){const r=await fetch(draftURL,{method:'DELETE',headers:draftHeaders});if(!r.ok)throw Error('Could not reset local draft')}else localStorage.removeItem(KEY);season=structuredClone(base);render()}catch(err){report(err)}}};
  const rename=el('rename');rename.elements.team.onchange=e=>{const t=team(e.target.value);rename.elements.name.value=t.name;rename.elements.captain.value=t.captain??''};
  el('rename').onsubmit=async e=>{e.preventDefault();let v=new FormData(e.target),next=structuredClone(season);let t=next.teams.find(t=>t.id===Number(v.get('team')));const name=v.get('name').trim(),captain=shortName(v.get('captain'));if(name!==t.name){t.name=name;t.nameNeedsVerification=false}if(captain)t.captain=captain;else delete t.captain;try{await save(next)}catch(err){report(err)}};
 }
}
el('division').onchange=e=>{division=e.target.value;editing=null;selected=defaultTeam(division);render()};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{if(publicMode&&b.dataset.view==='data')return;view=b.dataset.view;editing=null;render()});
render();
if(publicMode)checkForUpdate();
