import {el,button,paragraph,status,downloadText} from '../core/dom.js';
import {readState,updateState,makeId,subscribe} from '../core/storage.js';
export function mount(host,ctx,args={}){
  let selected=readState().notes[0]?.id||null,saveTimer,draft=null;
  const list=el('div',{class:'note-list'}),title=el('input',{placeholder:'Give your note a title',maxlength:100,'aria-label':'Note title'}),body=el('textarea',{class:'note-editor',placeholder:'A thought, a plan, a small idea…','aria-label':'Note text',maxlength:60000}),saved=status('Saved in this browser.');
  function flush(){
    clearTimeout(saveTimer);if(!draft)return;
    const pending=draft;draft=null;
    const ok=updateState(state=>{const note=state.notes.find(note=>note.id===pending.id);if(note){note.title=pending.title.trim()||'Untitled note';note.body=pending.body;note.updated=Date.now();}});
    saved.textContent=ok?'Saved in this browser.':'Could not save. Export this note before leaving.';
    renderList();
  }
  const editor=el('div',{class:'note-detail'},title,body,saved,el('div',{class:'app-toolbar'},button('Export note',()=>{flush();const note=readState().notes.find(note=>note.id===selected);if(note)downloadText(`${note.title.replace(/[^\w -]/g,'').slice(0,60)||'note'}.txt`,note.body);}),button('Delete note',()=>{flush();if(!selected)return;const previous=readState().notes.find(note=>note.id===selected);updateState(state=>{state.notes=state.notes.filter(note=>note.id!==selected);});selected=readState().notes[0]?.id||null;render();ctx.notify('Note removed.',()=>{flush();updateState(state=>state.notes.unshift(previous));selected=previous.id;render();});},'button quiet')));
  function create(){flush();const note={id:makeId(),title:'Untitled note',body:'',updated:Date.now()};updateState(state=>state.notes.unshift(note));selected=note.id;render();title.focus();title.select();}
  function renderList(){const notes=readState().notes;list.replaceChildren(...notes.map(note=>button([el('strong',{},note.title||'Untitled note'),el('span',{},note.body.slice(0,70)||'A fresh page')],()=>{flush();selected=note.id;render();},`note-item${note.id===selected?' selected':''}`)));if(!notes.length)list.append(paragraph('Your first idea starts here. Create a note to begin.'));}
  function render(){renderList();const note=readState().notes.find(note=>note.id===selected);editor.hidden=!note;if(note){title.value=note.title;body.value=note.body;}}
  for(const input of[title,body])input.addEventListener('input',()=>{draft={id:selected,title:title.value,body:body.value};saved.textContent='Saving…';clearTimeout(saveTimer);saveTimer=setTimeout(flush,400);});
  host.append(el('div',{class:'app-intro'},paragraph('A calm place for your ideas. Notes are saved only in this browser.')),el('div',{class:'notes-layout'},el('aside',{class:'notes-sidebar'},button('New note',create,'button primary'),list),editor));render();if(args.new)create();
  const unsubscribe=subscribe(()=>{if(!draft&&document.activeElement!==title&&document.activeElement!==body){if(!readState().notes.some(note=>note.id===selected))selected=readState().notes[0]?.id||null;render();}});
  return {onOpen(args){if(args?.new)create();else{flush();render();}},destroy(){unsubscribe();flush();}};
}
