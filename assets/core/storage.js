const KEY='niro.workspace.v1';
const defaults=()=>({version:1,notes:[],tasks:[],preferences:{accent:'blue',appearance:'light',wallpaper:'bloom',name:''},focus:{duration:1500,remaining:1500,end:null}});
export function sanitizeState(data){
  const clean=defaults();if(!data||data.version!==1)return clean;
  const seen=new Set(),safeId=id=>typeof id==='string'&&id.length>0&&id.length<=120&&!seen.has(id);
  clean.notes=(Array.isArray(data.notes)?data.notes:[]).filter(note=>{if(!note||!safeId(note.id)||typeof note.body!=='string')return false;seen.add(note.id);return true;}).slice(0,500).map(note=>({id:note.id,title:typeof note.title==='string'?note.title.slice(0,100):'Untitled note',body:note.body.slice(0,60000),updated:Number.isFinite(note.updated)?note.updated:Date.now()}));
  seen.clear();clean.tasks=(Array.isArray(data.tasks)?data.tasks:[]).filter(task=>{if(!task||!safeId(task.id)||typeof task.text!=='string'||!task.text.trim())return false;seen.add(task.id);return true;}).slice(0,1000).map(task=>({id:task.id,text:task.text.slice(0,300),done:task.done===true}));
  const prefs=data.preferences||{};for(const [key,allowed]of Object.entries({accent:['blue','mint','violet','coral'],appearance:['light','dark','system'],wallpaper:['bloom','coast','dusk','plain']}))if(allowed.includes(prefs[key]))clean.preferences[key]=prefs[key];
  clean.preferences.name=typeof prefs.name==='string'?prefs.name.slice(0,30):'';
  const timer=data.focus||{};if(Number.isFinite(timer.duration)&&timer.duration>=60&&timer.duration<=10800)clean.focus.duration=Math.round(timer.duration);
  clean.focus.remaining=Number.isFinite(timer.remaining)?Math.max(0,Math.min(clean.focus.duration,Math.round(timer.remaining))):clean.focus.duration;
  clean.focus.end=Number.isFinite(timer.end)&&timer.end>0&&timer.end<=Date.now()+10800000?timer.end:null;
  return clean;
}
let state;
try{state=sanitizeState(JSON.parse(localStorage.getItem(KEY)||'null'));
  if(!state.notes.length){const legacy=localStorage.getItem('niropad_data');if(legacy)state.notes=[{id:crypto.randomUUID(),title:'Imported note',body:legacy,updated:Date.now()}];}
}catch{state=defaults();}
const listeners=new Set();let issue='';
export function readState(){return structuredClone(state);}
export function updateState(change){
  const next=structuredClone(state);change(next);
  try{localStorage.setItem(KEY,JSON.stringify(next));issue='';}catch{issue='Your browser could not save this change. Export your notes before leaving.';}
  state=next;listeners.forEach(listener=>listener(readState(),issue));return !issue;
}
export function subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}
export function storageIssue(){return issue;}
export function makeId(){return crypto.randomUUID();}
