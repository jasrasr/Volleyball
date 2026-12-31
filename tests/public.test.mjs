import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {publicSeason} from '../scripts/public-season.mjs';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
test('public export drops private properties and raw snapshots',()=>{
 const s=JSON.parse(read('data/season.json'));s.teams[0].email='private@example.com';s.teams[0].phone='private';s.privateRoster=['personal'];s.snapshots=[{private:'secret'}];
 const out=publicSeason(s);assert.equal(out.teams.length,54);assert.equal(out.teams[0].email,undefined);assert.equal(out.teams[0].phone,undefined);assert.equal(out.privateRoster,undefined);assert.deepEqual(out.snapshots,[]);
});
test('deploy folder is a read-only shell with relative assets and fresh baseline data',()=>{
 assert.deepEqual(readdirSync(new URL('deploy/volleyball/',root)).sort(),['app.js','data','engine.js','index.html','styles.css']);
 const html=read('deploy/volleyball/index.html');assert.ok(html.includes('data-mode="public"'));assert.ok(!html.includes('data-view="data"'));assert.ok(html.includes('src="./app.js"'));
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
