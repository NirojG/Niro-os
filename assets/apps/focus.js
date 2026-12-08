import {el,button,paragraph} from '../core/dom.js';
import {readState,updateState,subscribe} from '../core/storage.js';
import {remainingSeconds,formatTime} from '../core/timer.js';
export function mount(host,ctx){
  const clock=el('div',{class:'focus-clock','aria-live':'off'}),label=el('p',{class:'focus-label'},'A little space to focus.'),start=button('Start focusing',toggle,'button primary'),reset=button('Reset',()=>updateState(state=>{state.focus={...state.focus,remaining:state.focus.duration,end:null};}),'button secondary');
  const presets=el('div',{class:'timer-presets'},...[25,50,5].map(minutes=>button(minutes===5?'5 min break':`${minutes} min`,()=>updateState(state=>state.focus={duration:minutes*60,remaining:minutes*60,end:null}),'button quiet')));
  function toggle(){updateState(state=>{const remaining=remainingSeconds(state.focus);state.focus=state.focus.end?{...state.focus,remaining,end:null}:{...state.focus,remaining:remaining||state.focus.duration,end:Date.now()+(remaining||state.focus.duration)*1000};});}
  function render(){const timer=readState().focus,remaining=remainingSeconds(timer);clock.textContent=formatTime(remaining);start.textContent=timer.end?'Pause timer':remaining===0?'Start again':'Start focusing';label.textContent=timer.end?'One thing at a time. You have this.':remaining===0?'Time for a breath. Your session is complete.':'A little space to focus.';if(timer.end&&remaining===0){updateState(state=>{state.focus.end=null;state.focus.remaining=0;});ctx.notify('Focus session complete. Take a small break.');}}
  host.append(el('div',{class:'focus-app'},el('span',{class:'focus-flower','aria-hidden':'true'},'✳'),label,clock,presets,el('div',{class:'app-toolbar'},start,reset),paragraph('This timer stays in your browser. It does not block other apps or send notifications.')));const interval=setInterval(render,500),unsubscribe=subscribe(render);render();return{destroy(){clearInterval(interval);unsubscribe();}};
}
