// File Name: scripts/sync-website.mjs
// Author: Jason Lamb (with help from ChatGPT)
// Description: Copy only generated public files to a local website checkout.
// Revision: 1.0.0
// Created Date: 2026-12-31
// Modified Date: 2026-12-31
// Changelog: 1.0.0 - Explicit public-only one-way local synchronization.
import {execFileSync} from 'node:child_process';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdirSync,copyFileSync,existsSync,lstatSync} from 'node:fs';
const args=process.argv.slice(2);
if(args.length!==1)throw Error('Usage: node scripts/sync-website.mjs <local website checkout>');
const repo=resolve(args[0]);
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();
if(resolve(git('rev-parse','--show-toplevel'))!==repo)throw Error('Specify the website checkout root');
const origin=git('remote','get-url','origin');
if(!/(?:github\.com[:/])jasrasr\/website(?:\.git)?\/?$/i.test(origin))throw Error('Expected jasrasr/website origin');
if(git('status','--porcelain','--','volleyball'))throw Error('Existing volleyball changes; commit or review them first');
const root=fileURLToPath(new URL('../',import.meta.url));
execFileSync(process.execPath,[join(root,'scripts','build-public.mjs')],{stdio:'inherit'});
const target=join(repo,'volleyball');
for(const relative of ['index.html','app.js','engine.js','styles.css','data/season.json']){
 const dst=join(target,relative);
 for(const path of [target,dirname(dst),dst])if(existsSync(path)&&lstatSync(path).isSymbolicLink())throw Error('Refusing to follow a symlink: '+path);
 mkdirSync(dirname(dst),{recursive:true});
 copyFileSync(join(root,'deploy','volleyball',relative),dst);
}
console.log('Copied public files only. Review git diff and open a PR; no commit, push or hosting change was performed.');
