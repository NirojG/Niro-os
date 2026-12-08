import {el,button,paragraph,formRow} from '../core/dom.js';
import {readState,updateState,subscribe,makeId} from '../core/storage.js';
export function mount(host,ctx){
  const input=el('input',{placeholder:'What would you like to get done?',maxlength:200,'aria-label':'New task'}),form=el('form',{class:'task-form'},input,el('button',{class:'button primary',type:'submit'},'Add task')),list=el('div',{class:'task-list'}),summary=el('p',{class:'task-summary'});
  form.addEventListener('submit',event=>{event.preventDefault();const text=input.value.trim();if(!text)return;updateState(state=>state.tasks.push({id:makeId(),text,done:false,created:Date.now()}));input.value='';input.focus();});
  function render(){const tasks=readState().tasks;const done=tasks.filter(task=>task.done).length;summary.textContent=tasks.length?`${tasks.length-done} to do · ${done} complete`:'A little less in your head. A little more on the page.';list.replaceChildren(...tasks.map(task=>{
    const check=el('input',{type:'checkbox',checked:task.done,'aria-label':`Complete ${task.text}`});check.addEventListener('change',()=>updateState(state=>{state.tasks.find(item=>item.id===task.id).done=check.checked;}));
    const remove=button('Remove',()=>{updateState(state=>{state.tasks=state.tasks.filter(item=>item.id!==task.id);});ctx.notify('Task removed.',()=>updateState(state=>state.tasks.push(task)));},'text-button');
    return el('div',{class:`task-row${task.done?' done':''}`},el('label',{},check,el('span',{},task.text)),remove);
  }));if(!tasks.length)list.append(el('div',{class:'empty-state'},el('h3',{},'Start small'),paragraph('Add your first task above. Your list stays in this browser.')));}
  const unsubscribe=subscribe(render);host.append(el('div',{class:'app-intro'},el('h3',{},'One small step at a time'),paragraph('Keep a simple list. Check things off. Make room for what comes next.')),form,summary,list);render();return{destroy:unsubscribe};
}
