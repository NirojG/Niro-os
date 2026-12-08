// Static frontend validation. No external requests and no production writes.
import assert from 'node:assert/strict';
import {readFile,readdir,access} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url));
async function files(dir){const entries=await readdir(dir,{withFileTypes:true});return(await Promise.all(entries.map(item=>item.isDirectory()?files(path.join(dir,item.name)):[path.join(dir,item.name)]))).flat();}
const modules=(await files(path.join(root,'assets'))).filter(name=>name.endsWith('.js'));
for(const name of modules){const result=spawnSync(process.execPath,['--check',name],{encoding:'utf8'});assert.equal(result.status,0,`${path.relative(root,name)}\n${result.stderr}`);}
const html=await readFile(path.join(root,'index.html'),'utf8');
let assetCount=0;for(const match of html.matchAll(/(?:src|href)="(assets\/[^"#?]+)"/g)){await access(path.join(root,match[1]));assetCount++;}
for(const name of modules){const source=await readFile(name,'utf8');for(const match of source.matchAll(/(?:from\s*|import\s*\()\s*['"](\.[^'"]+)['"]/g))await access(path.resolve(path.dirname(name),match[1]));}
assert(!/on(?:click|load|error)=/i.test(html),'Keep shell events in JavaScript modules.');
assert(html.includes('id="workspace-main"')&&html.includes('class="skip-link"'),'Keep keyboard skip navigation.');
console.log(`Checked ${modules.length} JavaScript modules, local imports, ${assetCount} shell assets, and keyboard navigation.`);
