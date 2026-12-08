import test from 'node:test';
import assert from 'node:assert/strict';
import {executeCommand} from '../assets/apps/terminal.js';
const catalog=[{id:'notes',name:'Notes',keywords:'write memo'},{id:'calc',name:'Calculator & converter',keywords:'math currency'},{id:'assistant',name:'Niro Assistant',keywords:'ai help'}];
test('terminal opens only a matching catalogued workspace app',()=>{
  assert.deepEqual(executeCommand('open notes',{catalog}).action,{type:'open',app:'notes',name:'Notes'});
  assert.equal(executeCommand('OPEN "Calculator & converter"',{catalog}).action.app,'calc');
  for(const command of ['open https://example.test','open notes; alert(1)','open ../../private','open root'])assert.equal(executeCommand(command,{catalog}).action,undefined);
});
test('terminal calculations use the arithmetic parser and echo stays literal',()=>{
  assert.equal(executeCommand('calc (24 + 6) / 3').output,'10');
  assert.equal(executeCommand('calc 1/0').error,true);
  assert.equal(executeCommand('calc globalThis.injected=true').error,true);
  const text='$(secret) <script>alert(1)</script>';assert.equal(executeCommand('echo '+text).output,text);
  assert.equal(executeCommand('sh -c whoami').error,true);assert.equal(executeCommand('fetch https://example.test').error,true);
});
test('terminal reports real local scope and supports useful display commands',()=>{
  const fixed=new Date('2026-12-08T10:00:00Z');assert.equal(executeCommand('date',{now:fixed}).output,fixed.toLocaleString());
  assert.match(executeCommand('whoami').output,/Browser workspace visitor/);assert.match(executeCommand('about').output,/browser workspace/);
  assert.match(executeCommand('apps',{catalog}).output,/notes\s+Notes/);assert.match(executeCommand('help').output,/open <app>/);
  assert.equal(executeCommand('clear').clear,true);assert.equal(executeCommand('x'.repeat(1601)).error,true);
});
