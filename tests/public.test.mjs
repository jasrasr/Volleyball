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
