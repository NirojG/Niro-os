import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {calculate,convertUnit} from '../assets/core/math.js';
import {remainingSeconds,formatTime} from '../assets/core/timer.js';
import {parseActions} from '../assets/core/agent-actions.js';

// Small DOM/storage stubs exercise the real app modules without a browser or external services.
class TestNode {
  constructor(tag='text',text=''){this.tagName=tag.toUpperCase();this.children=[];this.attributes={};this.events=new Map();this.value='';this.hidden=false;this.style={};this._text=text;this.className='';this.selectionStart=0;this.selectionEnd=0;this.classList={contains:name=>this.className.split(/\s+/).includes(name),toggle:(name,force)=>{const values=new Set(this.className.split(/\s+/).filter(Boolean));const on=force??!values.has(name);if(on)values.add(name);else values.delete(name);this.className=[...values].join(' ');return on;}};}
  get textContent(){return this._text+this.children.map(child=>child.textContent).join('');}
  set textContent(value){this._text=String(value);this.children=[];}
  append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
  replaceChildren(...nodes){this.children=[];this._text='';this.append(...nodes);}
  setAttribute(name,value){this.attributes[name]=String(value);}
  getAttribute(name){return this.attributes[name]??null;}
  addEventListener(name,fn){if(!this.events.has(name))this.events.set(name,[]);this.events.get(name).push(fn);}
  removeEventListener(name,fn){this.events.set(name,(this.events.get(name)||[]).filter(item=>item!==fn));}
  dispatch(name,extra={}){for(const fn of this.events.get(name)||[])fn({target:this,preventDefault(){},...extra});}
  click(){this.dispatch('click');}
  focus(){document.activeElement=this;}
  select(){this.selectionStart=0;this.selectionEnd=this.value.length;}
  setSelectionRange(start,end){this.selectionStart=start;this.selectionEnd=end;}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(item=>item!==this);}
}
const disk=new Map();let rejectWrites=false;
globalThis.Node=TestNode;
globalThis.document={activeElement:null,createElement:tag=>new TestNode(tag),createTextNode:text=>new TestNode('text',String(text))};
globalThis.localStorage={getItem:key=>disk.get(key)??null,setItem:(key,value)=>{if(rejectWrites)throw new Error('Storage quota reached');disk.set(key,String(value));}};
globalThis.location={href:'https://example.test/'};
const storage=await import('../assets/core/storage.js');
const notes=await import('../assets/apps/notes.js');
const {createWindowManager}=await import('../assets/core/windows.js');
const {requestJson}=await import('../assets/core/dom.js');
const terminal=await import('../assets/apps/terminal.js');
function all(node){return [node,...node.children.flatMap(all)];}
function byLabel(host,label){const node=all(host).find(node=>node.getAttribute('aria-label')===label);assert(node,`Missing ${label}`);return node;}
function clickText(host,text){const node=all(host).find(node=>node.tagName==='BUTTON'&&node.textContent===text);assert(node,`Missing button ${text}`);node.dispatch('click');}
function clickNote(host,title){const node=all(host).find(node=>node.tagName==='BUTTON'&&node.children.some(child=>child.tagName==='STRONG'&&child.textContent===title));assert(node,`Missing note ${title}`);node.dispatch('click');}
function seedNotes(){rejectWrites=false;storage.updateState(state=>{state.notes=[{id:'a',title:'A',body:'Original A',updated:1},{id:'b',title:'B',body:'Original B',updated:1}];state.tasks=[];});}
function fakeDebounce(){const previousSet=globalThis.setTimeout,previousClear=globalThis.clearTimeout;let sequence=0;const queue=new Map();globalThis.setTimeout=fn=>{const id=++sequence;queue.set(id,fn);return id;};globalThis.clearTimeout=id=>queue.delete(id);return{flush(){for(const [id,fn]of [...queue]){queue.delete(id);fn();}},restore(){globalThis.setTimeout=previousSet;globalThis.clearTimeout=previousClear;}};}

test('arithmetic respects precedence, unary signs and parentheses',()=>{
  assert.equal(calculate('(24 + 6) / 3'),10);
  assert.equal(calculate('-2 * (3 + 4) + 10 % 3'),-13);
  assert.equal(calculate('1.5 + .25'),1.75);
});
test('arithmetic rejects code, incomplete expressions and invalid numeric results',()=>{
  globalThis.__calculatorExecuted=false;
  for(const input of ['globalThis.__calculatorExecuted=true','1;alert(1)','2 +','(1+2','1/0','1%0','9'.repeat(241),'('.repeat(31)+'1'+')'.repeat(31)])assert.throws(()=>calculate(input));
  assert.equal(globalThis.__calculatorExecuted,false);
});
test('unit conversion handles boundaries and rejects a blank amount',()=>{
  assert.deepEqual(convertUnit(-40,'c-f'),[-40,'°F']);
  assert.deepEqual(convertUnit(32,'f-c'),[0,'°C']);
  assert(Math.abs(convertUnit(1,'mi-km')[0]-1.609344)<1e-8);
  for(const value of ['', '   ', NaN, Infinity])assert.throws(()=>convertUnit(value,'c-f'));
  assert.throws(()=>convertUnit(1,'unknown'));
});
test('focus timer uses absolute time after backgrounding and freezes paused time',()=>{
  const now=100000;
  assert.equal(remainingSeconds({end:now+1500,remaining:99},now),2);
  assert.equal(remainingSeconds({end:now+1500,remaining:99},now+2000),0);
  assert.equal(remainingSeconds({end:null,remaining:73},now+999999),73);
  assert.equal(formatTime(1500),'25:00');assert.equal(formatTime(0),'00:00');assert.equal(formatTime(-3),'00:00');
});
test('agent actions accept workspace commands and discard arbitrary execution or URLs',()=>{
  const answer='Here you go. <SYS_ACTION>{"cmd":"OPEN_APP","arg":"app-notes"}</SYS_ACTION><SYS_ACTION>{"cmd":"REBOOT","arg":"now"}</SYS_ACTION><SYS_ACTION>{"cmd":"OPEN_APP","arg":"https://bad.example"}</SYS_ACTION><SYS_ACTION>{bad}</SYS_ACTION>';
  const result=parseActions(answer);assert.deepEqual(result.actions,[{type:'open',app:'notes'}]);assert.equal(result.text,'Here you go.');
  assert.equal(parseActions('<SYS_ACTION>{"cmd":"OPEN_APP","arg":"app-weather"}</SYS_ACTION>'.repeat(10)).actions.length,4);
  assert.throws(()=>parseActions(null));
});
test('storage returns detached snapshots and reports failed persistence',()=>{
  seedNotes();const snapshot=storage.readState();snapshot.notes[0].body='outside mutation';assert.equal(storage.readState().notes[0].body,'Original A');
  const before=disk.get('niro.workspace.v1');let reported='';const unsubscribe=storage.subscribe((state,issue)=>{reported=issue;});rejectWrites=true;
  assert.equal(storage.updateState(state=>state.tasks.push({id:'local',text:'Unsaved task',done:false})),false);
  assert.equal(disk.get('niro.workspace.v1'),before);assert.match(reported,/could not save/i);assert.match(storage.storageIssue(),/could not save/i);
  unsubscribe();rejectWrites=false;
});
test('corrupt persisted rows and settings recover without losing valid saved content',async()=>{
  const saved=disk.get('niro.workspace.v1'),legacy=disk.get('niropad_data');
  disk.delete('niropad_data');
  disk.set('niro.workspace.v1',JSON.stringify({version:1,notes:[null,{id:'bad',body:null},{id:'valid',title:'Saved note',body:'Keep this text',updated:1},{id:'valid',title:'Duplicate',body:'Must not duplicate'}],tasks:[null,{id:'bad',text:{}},{id:'task',text:'Keep this task',done:true}],preferences:{name:{bad:true},accent:'url(javascript:bad)',appearance:'unknown',wallpaper:'unlisted'},focus:{duration:'bad',remaining:-10,end:'nonsense'}}));
  try{
    const hydrated=await import(`../assets/core/storage.js?corrupt-fixture=${Date.now()}`);const state=hydrated.readState();
    assert.equal(state.notes.find(note=>note.id==='valid').body,'Keep this text');assert.equal(state.notes.filter(note=>note.id==='valid').length,1);
    assert(state.notes.every(note=>typeof note.id==='string'&&typeof note.title==='string'&&typeof note.body==='string'));
    assert.equal(state.tasks.find(task=>task.id==='task').text,'Keep this task');assert(state.tasks.every(task=>typeof task.text==='string'&&typeof task.done==='boolean'));
    assert.equal(typeof state.preferences.name,'string');assert(['blue','mint','violet','coral'].includes(state.preferences.accent));assert(['light','dark','system'].includes(state.preferences.appearance));
    assert(Number.isFinite(state.focus.duration)&&state.focus.duration>0);assert(Number.isFinite(state.focus.remaining)&&state.focus.remaining>=0&&state.focus.remaining<=state.focus.duration);assert.equal(state.focus.end,null);
  }finally{if(saved===undefined)disk.delete('niro.workspace.v1');else disk.set('niro.workspace.v1',saved);if(legacy===undefined)disk.delete('niropad_data');else disk.set('niropad_data',legacy);}
});
test('legacy saved note migration preserves the original text',async()=>{
  const saved=disk.get('niro.workspace.v1'),legacy=disk.get('niropad_data');disk.delete('niro.workspace.v1');disk.set('niropad_data','Existing legacy note\nwith another line.');
  try{const hydrated=await import(`../assets/core/storage.js?legacy-fixture=${Date.now()}`);assert.equal(hydrated.readState().notes[0].body,'Existing legacy note\nwith another line.');}
  finally{if(saved===undefined)disk.delete('niro.workspace.v1');else disk.set('niro.workspace.v1',saved);if(legacy===undefined)disk.delete('niropad_data');else disk.set('niropad_data',legacy);}
});
test('notes preserve an unsaved draft when switching or creating another note',()=>{
  seedNotes();const clock=fakeDebounce(),host=new TestNode('main');let controller;
  try{
    controller=notes.mount(host,{notify(){}});let body=byLabel(host,'Note text');body.value='Edited A';body.dispatch('input');clickNote(host,'B');clock.flush();
    assert.equal(storage.readState().notes.find(note=>note.id==='a').body,'Edited A');assert.equal(storage.readState().notes.find(note=>note.id==='b').body,'Original B');
    body=byLabel(host,'Note text');body.value='Edited B';body.dispatch('input');clickText(host,'New note');clock.flush();
    assert.equal(storage.readState().notes.find(note=>note.id==='b').body,'Edited B');assert.equal(storage.readState().notes[0].body,'');
  }finally{controller?.destroy();clock.restore();}
});
test('note deletion undo restores the latest draft, and closing flushes edits',()=>{
  seedNotes();const clock=fakeDebounce(),host=new TestNode('main');let undo,controller;
  try{
    controller=notes.mount(host,{notify(message,action){undo=action;}});const body=byLabel(host,'Note text');body.value='Latest before deletion';body.dispatch('input');clickText(host,'Delete note');clock.flush();assert(!storage.readState().notes.some(note=>note.id==='a'));
    assert.equal(typeof undo,'function');undo();assert.equal(storage.readState().notes.find(note=>note.id==='a').body,'Latest before deletion');
    byLabel(host,'Note text').value='Latest before close';byLabel(host,'Note text').dispatch('input');controller.destroy();controller=null;clock.flush();assert.equal(storage.readState().notes.find(note=>note.id==='a').body,'Latest before close');
  }finally{controller?.destroy();clock.restore();}
});
test('exporting a note immediately after typing uses the latest draft',async()=>{
  seedNotes();const clock=fakeDebounce(),host=new TestNode('main');let controller,exported;
  const createObjectURL=URL.createObjectURL,revokeObjectURL=URL.revokeObjectURL;
  URL.createObjectURL=blob=>{exported=blob;return 'blob:note-export-fixture';};URL.revokeObjectURL=()=>{};
  try{
    controller=notes.mount(host,{notify(){}});const body=byLabel(host,'Note text');body.value='Current exported text';body.dispatch('input');clickText(host,'Export note');
    assert(exported instanceof Blob);assert.equal(await exported.text(),'Current exported text');
  }finally{controller?.destroy();clock.restore();URL.createObjectURL=createObjectURL;URL.revokeObjectURL=revokeObjectURL;}
});
test('network requests retain a timeout when the caller provides an abort signal',async()=>{
  const originalFetch=globalThis.fetch,timeoutDescriptor=Object.getOwnPropertyDescriptor(AbortSignal,'timeout');
  let deadline;
  Object.defineProperty(AbortSignal,'timeout',{...timeoutDescriptor,value:()=>{deadline=new AbortController();return deadline.signal;}});
  globalThis.fetch=(url,options)=>new Promise((resolve,reject)=>{const abort=()=>reject(options.signal.reason);if(options.signal.aborted)abort();else options.signal.addEventListener('abort',abort,{once:true});});
  const caller=new AbortController();
  try{
    const pending=requestJson('/test-service',{signal:caller.signal});
    if(deadline)deadline.abort(new DOMException('Deadline reached','TimeoutError'));
    const result=await Promise.race([pending.then(()=>({}),error=>({error})),new Promise(resolve=>setTimeout(()=>resolve({noDeadline:true}),60))]);
    assert(result.error&&/deadline|timeout|long/i.test(`${result.error.name} ${result.error.message}`),'A caller signal must not disable the request deadline');
    const cancelled=new AbortController();const stopped=requestJson('/test-service',{signal:cancelled.signal});cancelled.abort(new DOMException('Closed app','AbortError'));await assert.rejects(stopped,{name:'AbortError'});
  }finally{caller.abort();globalThis.fetch=originalFetch;Object.defineProperty(AbortSignal,'timeout',timeoutDescriptor);}
});
test('closing and reopening an app does not mount a stale pending load',async()=>{
  const layer=new TestNode('main');let resolveFirst,resolveSecond,calls=0,mounts=0;
  const manager=createWindowManager(layer,()=>new Promise(resolve=>{if(calls++===0)resolveFirst=resolve;else resolveSecond=resolve;}),{});
  const first=manager.open('notes');manager.close('notes');const second=manager.open('notes');
  const module={mount(){mounts++;return{destroy(){}};}};
  resolveFirst(module);await first;assert.equal(mounts,0,'A stale window must not mount an app controller');
  resolveSecond(module);await second;assert.equal(mounts,1);assert.equal(layer.children.length,1);manager.close('notes');
});
test('closing a window during async mounting disposes the late controller',async()=>{
  const layer=new TestNode('main');let finishMount,destroyed=0;
  const manager=createWindowManager(layer,async()=>({mount:()=>new Promise(resolve=>{finishMount=resolve;})}),{});
  const opening=manager.open('notes');await Promise.resolve();assert.equal(typeof finishMount,'function');manager.close('notes');
  finishMount({destroy(){destroyed++;}});await opening;assert.equal(destroyed,1,'Late controllers must not leave subscriptions or timers behind');assert.equal(manager.list().length,0);
});
test('terminal history restores an unfinished command and output remains text',()=>{
  const host=new TestNode('main');const controller=terminal.mount(host,{openApp(){throw new Error('No app opening expected');}});
  try{
    const input=byLabel(host,'Terminal command'),form=all(host).find(node=>node.tagName==='FORM');
    input.value='echo first';form.dispatch('submit');input.value='echo unfinished';input.dispatch('keydown',{key:'ArrowUp'});assert.equal(input.value,'echo first');input.dispatch('keydown',{key:'ArrowDown'});assert.equal(input.value,'echo unfinished');
    input.value='echo <script>not executable</script>';form.dispatch('submit');assert(host.textContent.includes('<script>not executable</script>'));assert(!all(host).some(node=>node.tagName==='SCRIPT'));
    controller.destroy();input.value='unchanged';input.dispatch('keydown',{key:'ArrowUp'});assert.equal(input.value,'unchanged');
  }finally{controller.destroy();}
});
test('every frontend JavaScript module parses before publication',async()=>{
  const files=[];
  async function walk(directory){for(const entry of await readdir(directory,{withFileTypes:true})){const url=new URL(entry.name+(entry.isDirectory()?'/':''),directory);if(entry.isDirectory())await walk(url);else if(/\.m?js$/.test(entry.name))files.push(url);}}
  await walk(new URL('../assets/',import.meta.url));assert(files.length>10,'Discover the full frontend rather than a fixed module list');
  for(const file of files){const result=spawnSync(process.execPath,['--check',fileURLToPath(file)],{encoding:'utf8',windowsHide:true});assert.equal(result.status,0,`${fileURLToPath(file)}\n${result.stderr}`);}
});
