// Fake-fixture CLI tests only. Never reads legacy hosting files or contacts services.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdir,mkdtemp,writeFile,readFile,access,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const local=path.resolve(root,'.local');await mkdir(local,{recursive:true});
const temporary=await mkdtemp(path.join(local,'migration-test-'));
assert(path.resolve(temporary).startsWith(local+path.sep));
const php=process.env.NIRO_OS_PHP||'php';
const script=path.join(root,'scripts','migrate-private-config.php');
const key='gsk_'+'FAKE_FIXTURE_ONLY_'.repeat(3);
const password='fake-fixture-only-password';
const fields=`$host = "localhost";\n$user = "fixture_user";\n$pass = "${password}";\n$dbname = "fixture_database";\n`;
async function fixture(name,options={}){
  const parent=path.join(temporary,name),docroot=path.join(parent,'legacy');await mkdir(docroot,{recursive:true});
  await writeFile(path.join(docroot,'bridge.php'),`<?php\n$GROQ_API_KEY = "${key}";\nfile_put_contents(__DIR__ . '/MUST_NOT_EXECUTE', 'unsafe');\n`);
  await writeFile(path.join(docroot,'chat_api.php'),`<?php\n${fields}${options.duplicate?'$pass = "ambiguous";\n':''}`);
  await writeFile(path.join(docroot,'heartbeat.php'),`<?php\n${options.mismatch?fields.replace('fixture_user','different_user'):fields}`);
  return{docroot,target:path.join(parent,'.niroos-private','config.php')};
}
function run(docroot){const result=spawnSync(php,[script,docroot],{encoding:'utf8',windowsHide:true});assert(!result.stdout.includes(key)&&!result.stderr.includes(key)&&!result.stdout.includes(password)&&!result.stderr.includes(password));return result;}
try{
  const good=await fixture('success');const result=run(good.docroot);assert.equal(result.status,0,result.stderr);
  const output=await readFile(good.target,'utf8');assert(output.includes(key)&&output.includes(password));assert(output.includes("'community_enabled' => true"));
  await assert.rejects(access(path.join(good.docroot,'MUST_NOT_EXECUTE')));
  const repeat=run(good.docroot);assert.notEqual(repeat.status,0);assert.equal(await readFile(good.target,'utf8'),output);
  const mismatch=await fixture('mismatch',{mismatch:true});assert.notEqual(run(mismatch.docroot).status,0);await assert.rejects(access(mismatch.target));
  const duplicate=await fixture('duplicate',{duplicate:true});assert.notEqual(run(duplicate.docroot).status,0);await assert.rejects(access(duplicate.target));
  const missing=await fixture('missing');await writeFile(path.join(missing.docroot,'bridge.php'),'<?php // no configured literal');assert.notEqual(run(missing.docroot).status,0);await assert.rejects(access(missing.target));
  assert.notEqual(run('relative-legacy-root').status,0);
  assert.notEqual(run(root).status,0);
  console.log('Passed migration checks: extraction, no legacy execution, no credential output, overwrite refusal, mismatch/duplicate/missing-field refusal, and explicit source path. No network calls.');
}finally{
  if(!path.resolve(temporary).startsWith(local+path.sep))throw new Error('Unsafe test cleanup path');
  await rm(temporary,{recursive:true,force:true});
}
