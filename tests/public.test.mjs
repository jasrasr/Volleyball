import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {publicSeason} from '../scripts/public-season.mjs';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
test('public export drops private properties and raw snapshots',()=>{
 const s=JSON.parse(read('data/season.json'));s.teams[0].email='private@example.com';s.teams[0].phone='private';s.privateRoster=['personal'];s.snapshots=[{private:'secret'}];
 const out=publicSeason(s);assert.equal(out.teams.length,54);assert.equal(out.teams[0].email,undefined);assert.equal(out.teams[0].phone,undefined);assert.equal(out.privateRoster,undefined);assert.deepEqual(out.snapshots,[]);
});
test('deploy folder is a read-only shell with relative assets and fresh baseline data',()=>{
 assert.deepEqual(readdirSync(new URL('deploy/volleyball/',root)).filter(x=>x!=='docs').sort(),['app.js','data','engine.js','index.html','styles.css']);
 const html=read('deploy/volleyball/index.html');assert.ok(html.includes('data-mode="public"'));assert.ok(!html.includes('data-view="data"'));assert.ok(html.includes('src="./app.js?v='));
 const {_header,...published}=JSON.parse(read('deploy/volleyball/data/season.json'));assert.equal(_header['File Name'],'volleyball/data/season.json');assert.deepEqual(published,publicSeason(JSON.parse(read('data/season.json'))));
 assert.ok(read('deploy/volleyball/app.js').includes("if(publicMode)throw Error('Public dashboard is read-only')"));
});

test('all teams have equal public presentation and Elo is explained',()=>{
 const data=JSON.parse(read('deploy/volleyball/data/season.json'));assert.equal(data.featuredTeam,undefined);
 const js=read('deploy/volleyball/app.js');assert.ok(!js.includes('Featured team'));assert.ok(!js.includes('season.featuredTeam'));assert.ok(js.includes('Elo is used for forecasts, not official standings.'));
 const css=read('deploy/volleyball/styles.css');assert.ok(!css.includes('.metric.feature'));assert.ok(!css.includes('tr.featured'));assert.ok(css.includes('grid-template-columns:repeat(4,1fr)'));
});

test('column subtitles and detailed explanations are published',()=>{
 const js=read('deploy/volleyball/app.js'),css=read('deploy/volleyball/styles.css'),docs=read('README.md');
 for(const caption of ['Division position','Number & name','Games played','Games won','Games lost','Win rate','Strength rating','Qualify chance','Game night','Opponents','Season stage','Fixture state','Game scores']){
  assert.ok(js.includes(caption),caption);assert.ok(docs.includes(caption),caption);
 }
 assert.ok(js.includes('scope="col"'));assert.ok(css.includes('.col-subtitle'));assert.ok(js.includes('standingsHead'));assert.ok(js.includes('fixtureHead'));
});

test('public export publishes captain names but no captain contact details',()=>{
 const s=JSON.parse(read('data/season.json'));Object.assign(s.teams[0],{captain:'Pat Example',captainEmail:'private@example.com',captainPhone:'private'});
 const t=publicSeason(s).teams[0];assert.equal(t.captain,'Pat E.');assert.equal(t.captainEmail,undefined);assert.equal(t.captainPhone,undefined);
});

test('public export publishes sub names and divisions only',()=>{
 const s=JSON.parse(read('data/season.json'));s.subs=[{name:'Pat Example',division:'C',gender:'M',phone:'private',email:'private@example.com'}];
 assert.deepEqual(publicSeason(s).subs,[{name:'Pat E.',division:'C',gender:'M'}]);
});

test('public export publishes roster names',()=>{
 const s=JSON.parse(read('data/season.json'));s.teams[0].players=[{name:'Pat Example',gender:'F',phone:'private'}];
 assert.deepEqual(publicSeason(s).teams[0].players,[{name:'Pat E.',gender:'F'}]);
});
test('committed and published names carry a last initial only',()=>{
 for(const p of ['data/season.json','deploy/volleyball/data/season.json']){
  const s=JSON.parse(read(p)),names=[...s.subs.map(x=>x.name),...s.teams.flatMap(t=>[...(t.players??[]).map(x=>x.name),...(t.captain?[t.captain]:[])])];
  assert.ok(names.length>300);for(const n of names)assert.match(n,/^\S+ \p{Lu}\.( (Jr|Sr)\.)?$/u,p);
 }
});
test('release version matches the changelog, page footer and README',()=>{
 const version=read('CHANGELOG.md').match(/^## (\d+\.\d+\.\d+)/m)[1];
 assert.ok(read('index.html').includes('v'+version));assert.ok(read('deploy/volleyball/index.html').includes('v'+version));assert.ok(read('README.md').includes('Version '+version));
});
test('public export keeps results and history with short names only',()=>{
 const s=JSON.parse(read('data/season.json'));
 s.matches=[{id:'a',date:'2027-01-07',home:32,away:27,phase:'regular',status:'completed',games:[],wins:[3,1]}];
 s.history={2026:{updated:'2026-05-01',divisions:[{id:'B #1',teams:[{number:1,name:'Team',captain:'Pat Example',phone:'private',wins:1,losses:3}]}],matches:[]}};
 const out=publicSeason(s);assert.deepEqual(out.matches[0].wins,[3,1]);
 assert.deepEqual(out.history[2026].divisions[0].teams[0],{number:1,name:'Team',wins:1,losses:3,captain:'Pat E.'});
});
test('committed 2026 history: match results add up to the final standings',()=>{
 const h=JSON.parse(read('data/season.json')).history[2026];
 for(const d of h.divisions)for(const t of d.teams){
  assert.match(t.captain,/^\S+ \p{Lu}\.( (Jr|Sr)\.)?$/u);
  const won=h.matches.filter(m=>m.phase==='regular').reduce((a,m)=>a+(m.home===t.number?m.wins[0]:m.away===t.number?m.wins[1]:0),0);
  assert.equal(won,t.wins,'team '+t.number);
 }
});
test('past champions are published and 2026 agrees with the playoff results',()=>{
 const s=JSON.parse(read('data/season.json')),out=publicSeason(s);
 assert.deepEqual(Object.keys(out.champions),['2023','2024','2025','2026']);
 const h=s.history[2026],names={uBB:'uBB',BB1:'BB #1',BB2:'BB #2',B1:'B #1',B2:'B #2','C+':'C+'};
 for(const [label,id] of Object.entries(names)){
  const teams=h.divisions.find(d=>d.id===id).teams,own=new Set(teams.map(t=>t.number));
  const f=h.matches.filter(m=>m.phase!=='regular'&&own.has(m.home)&&own.has(m.away)).at(-1),winner=teams.find(t=>t.number===(f.wins[0]>f.wins[1]?f.home:f.away)).name;
  assert.equal(out.champions[2026][label],winner,label);
 }
});
test('public export keeps the captain gender',()=>{
 const s=JSON.parse(read('data/season.json'));s.teams[0].captainGender='F';assert.equal(publicSeason(s).teams[0].captainGender,'F');
});

test('public export keeps venue driving miles',()=>{
 const s=JSON.parse(read('data/season.json'));s.venues=[{name:'A',address:'1 Main',miles:{B:2.5},minutes:{B:7},contact:'private'}];
 assert.deepEqual(publicSeason(s).venues,[{name:'A',address:'1 Main',miles:{B:2.5},minutes:{B:7}}]);
});
test('dark mode switch is published and applied before the page paints',()=>{
 const html=read('deploy/volleyball/index.html');
 assert.match(html,/<input type="checkbox" role="switch" id="theme">/);
 assert.ok(html.indexOf('volleyball-theme')<html.indexOf('styles.css'));
 assert.ok(read('deploy/volleyball/app.js').includes("setItem('volleyball-theme'"));
 assert.ok(read('deploy/volleyball/styles.css').includes(':root[data-theme=dark]'));
});
test('asset addresses carry a fingerprint, so a cached old copy is never used',()=>{
 const stamp=f=>createHash('sha256').update(read('deploy/volleyball/'+f)).digest('hex').slice(0,8);
 const html=read('deploy/volleyball/index.html');
 assert.ok(html.includes('href="./styles.css?v='+stamp('styles.css')+'"'));
 assert.ok(html.includes('src="./app.js?v='+stamp('app.js')+'"'));
 assert.ok(read('deploy/volleyball/app.js').includes("'./engine.js?v="+stamp('engine.js')+"'"));
});
test('public export publishes the announcement and the page has a place for it',()=>{
 const s=JSON.parse(read('data/season.json'));s.announcement='No games Jan 14.';
 assert.equal(publicSeason(s).announcement,'No games Jan 14.');
 assert.match(read('deploy/volleyball/index.html'),/<p id="announcement" class="announcement" role="status" hidden><\/p>/);
});
