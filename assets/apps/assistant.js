import {el,button,paragraph,requestJson,status} from '../core/dom.js';
import {apps} from './catalog.js';
import {parseActions} from '../core/agent-actions.js';
const conversation=[];
export function mount(host,ctx,args={}){
  let busy=false,controller=null;
  const log=el('div',{class:'assistant-messages',role:'log','aria-live':'polite','aria-label':'Conversation with Niro'}),input=el('textarea',{rows:2,maxlength:1600,placeholder:'Ask a question, or say “open notes”…','aria-label':'Message Niro'}),send=el('button',{type:'submit',class:'button primary'},'Send'),form=el('form',{class:'assistant-form'},input,send),info=status('Niro can help and open workspace apps. It cannot access your computer or private files.');
  function message(role,text){const bubble=el('div',{class:`assistant-message ${role}`},el('span',{class:'message-label'},role==='user'?'You':'Niro'),el('p',{},text));log.append(bubble);log.scrollTop=log.scrollHeight;return bubble;}
  message('assistant','Hello, I’m Niro. What would make your day a little easier? I can help you think something through, write, explore an idea, or find the right app.');
  for(const item of conversation.slice(-12))message(item.role,item.content);
  async function submit(text){
    text=text.trim();if(!text||busy||text.length>1600)return;
    input.value='';message('user',text);busy=true;send.disabled=true;form.setAttribute('aria-busy','true');
    const pending=message('assistant','Thinking…');
    try{
      const local=/^(?:please\s+)?(?:open|launch|show)(?:\s+me)?\s+(.+?)[.!]?$/i.exec(text);
      if(local){const query=local[1].toLowerCase();const found=apps.find(app=>app.name.toLowerCase().includes(query)||app.id===query||app.keywords.split(' ').includes(query));if(found){await ctx.openApp(found.id);pending.remove();message('assistant',`Opened ${found.name}. You can return to this conversation from the bottom bar.`);return;}}
      controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),35000);
      let data;try{data=await requestJson('bridge.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:[...conversation.slice(-12),{role:'user',content:text}]}),signal:controller.signal});}finally{clearTimeout(timeout);}
      const reply=data.choices?.[0]?.message?.content??data.reply;if(typeof reply!=='string'||!reply.trim())throw new Error('The assistant did not return a reply. Please try again.');
      const result=parseActions(reply),receipts=[];
      for(const action of result.actions){const app=apps.find(app=>app.id===action.app);if(action.type==='open'){await ctx.openApp(action.app);receipts.push(`Opened ${app.name}.`);}else if(action.app!=='assistant'){ctx.closeApp(action.app);receipts.push(`Closed ${app.name}.`);}}
      const visible=[result.text,...receipts].filter(Boolean).join('\n\n')||'I could not find a supported action in that response. Please choose an app from the library.';
      pending.remove();message('assistant',visible);conversation.push({role:'user',content:text},{role:'assistant',content:result.text||receipts.join(' ')});if(conversation.length>16)conversation.splice(0,conversation.length-16);
    }catch(error){pending.remove();message('assistant',error.name==='AbortError'?'That took longer than expected. Please try again.':error.message||'Niro is unavailable right now. Your local workspace apps still work.');}
    finally{busy=false;send.disabled=false;form.removeAttribute('aria-busy');controller=null;}
  }
  form.addEventListener('submit',event=>{event.preventDefault();submit(input.value);});input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();submit(input.value);}});
  const starters=el('div',{class:'assistant-starters'},...['What can I do here?','Open notes','Help me plan my day'].map(text=>button(text,()=>submit(text),'suggestion')));
  host.append(el('div',{class:'assistant-intro'},el('span',{class:'assistant-orb','aria-hidden':'true'},'✳'),el('div',{},el('h3',{},'A little help, whenever you need it'),paragraph('Think, create, and find your way around.'))),log,starters,form,info,paragraph('AI messages are sent to the configured external provider. Please keep personal or confidential information out of your questions.','fine-print'));
  if(args.message)submit(args.message);
  return{onOpen(next){if(next.message)submit(next.message);else input.focus();},destroy(){controller?.abort();}};
}
