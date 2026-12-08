import {el,button} from './dom.js';
import {icon} from '../icons.js';
import {apps} from '../apps/catalog.js';

export function createWindowManager(layer,loadApp,context){
  const windows=new Map(),listeners=new Set();let order=10,focused=null;
  function emit(){listeners.forEach(listener=>listener(list()));}
  function list(){return [...windows].map(([id,item])=>({id,name:item.app.name,icon:item.app.icon,visible:!item.window.hidden,focused:focused===id&&!item.window.hidden}));}
  function focus(id){const item=windows.get(id);if(!item)return;focused=id;item.window.hidden=false;item.window.style.zIndex=String(++order);for(const [key,value]of windows)value.window.classList.toggle('is-focused',key===id);emit();}
  function minimize(id){const item=windows.get(id);if(!item)return;item.window.hidden=true;focused=null;emit();}
  function close(id){const item=windows.get(id);if(!item)return;item.controller?.destroy?.();item.window.remove();windows.delete(id);focused=null;emit();context.onClose?.(id);}
  async function open(id,args={}){
    const app=apps.find(item=>item.id===id);if(!app)return;
    if(windows.has(id)){focus(id);windows.get(id).controller?.onOpen?.(args);return;}
    const title=el('h2',{id:`title-${id}`},app.name);
    const minimizeButton=button('',()=>minimize(id),'window-control');minimizeButton.setAttribute('aria-label',`Minimize ${app.name}`);minimizeButton.append(icon('minimize'));
    const maximizeButton=button('',()=>{win.classList.toggle('maximized');maximizeButton.setAttribute('aria-pressed',String(win.classList.contains('maximized')));},'window-control maximize-control');maximizeButton.setAttribute('aria-label',`Maximize ${app.name}`);maximizeButton.setAttribute('aria-pressed','false');maximizeButton.append(icon('maximize'));
    const closeButton=button('',()=>close(id),'window-control close-control');closeButton.setAttribute('aria-label',`Close ${app.name}`);closeButton.append(icon('close'));
    const bar=el('header',{class:'window-titlebar'},el('div',{class:'window-app-name'},icon(app.icon),title),el('div',{class:'window-controls'},minimizeButton,maximizeButton,closeButton));
    const content=el('div',{class:`window-content content-${id}`},el('p',{class:'loading-note'},'Opening your app…'));
    const win=el('section',{class:`app-window app-${id}`,role:'dialog','aria-modal':'false','aria-labelledby':`title-${id}`,tabindex:'-1'},bar,content);
    const offset=Math.min(windows.size,5)*24;win.style.left=`${32+offset}px`;win.style.top=`${24+offset}px`;
    const item={app,window:win,controller:null};windows.set(id,item);layer.append(win);focus(id);win.focus({preventScroll:true});
    win.addEventListener('pointerdown',()=>focus(id));
    bar.addEventListener('dblclick',event=>{if(!event.target.closest('button'))maximizeButton.click();});
    bar.addEventListener('pointerdown',event=>{
      if(event.target.closest('button')||win.classList.contains('maximized')||matchMedia('(max-width:760px)').matches||event.button!==0)return;
      event.preventDefault();const bounds=win.getBoundingClientRect(),area=layer.getBoundingClientRect();const start={x:event.clientX,y:event.clientY,left:bounds.left-area.left,top:bounds.top-area.top};bar.setPointerCapture(event.pointerId);
      const move=e=>{win.style.left=`${Math.max(0,Math.min(area.width-160,start.left+e.clientX-start.x))}px`;win.style.top=`${Math.max(0,Math.min(area.height-70,start.top+e.clientY-start.y))}px`;};
      const end=()=>{bar.removeEventListener('pointermove',move);bar.removeEventListener('pointerup',end);bar.removeEventListener('pointercancel',end);};
      bar.addEventListener('pointermove',move);bar.addEventListener('pointerup',end);bar.addEventListener('pointercancel',end);
    });
    try{
      const module=await loadApp(id);if(windows.get(id)!==item)return;
      content.replaceChildren();const controller=await module.mount(content,{...context,openApp:open,closeApp:close,listWindows:list},args);
      if(windows.get(id)!==item){controller?.destroy?.();return;}item.controller=controller;
    }
    catch(error){if(windows.get(id)!==item)return;content.replaceChildren(el('div',{class:'empty-state'},el('h3',{},'This app could not open'),el('p',{},'Please close it and try again. Your saved notes and tasks are still in this browser.')));console.error('App loading failed:',id,error);}
  }
  return {open,close,minimize,list,focus,hideAll(){for(const id of windows.keys())minimize(id);},subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}};
}
