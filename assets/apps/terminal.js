import {el,paragraph} from '../core/dom.js';
import {calculate} from '../core/math.js';
import {apps} from './catalog.js';

const welcome='Browser terminal • commands control only this workspace';
const help=[
  'help              Show these commands',
  'apps / ls         List workspace apps',
  'open <app>        Open an app by its ID or name',
  'calc <expression> Calculate numbers locally',
  'echo <text>       Display literal text',
  'date              Show your browser’s current date and time',
  'whoami / about    Explain this browser workspace',
  'clear             Clear the terminal display',
  '',
  'Examples: open notes   |   calc (24 + 6) / 3',
].join('\n');

// Interprets an explicit command vocabulary. It never evaluates JavaScript or shell syntax.
export function executeCommand(source,{catalog=apps,now=new Date()}={}){
  if(typeof source!=='string'||source.length>1600)return{output:'Keep commands under 1,600 characters.',error:true};
  const text=source.trim();if(!text)return{output:''};
  const match=/^(\S+)(?:\s+([\s\S]*))?$/.exec(text);
  const command=match[1].toLowerCase(),argument=match[2]??'';
  switch(command){
    case 'help':return{output:help};
    case 'clear':return{output:'',clear:true};
    case 'date':return{output:now.toLocaleString()};
    case 'echo':return{output:argument};
    case 'whoami':return{output:'Browser workspace visitor. No operating-system account is connected.'};
    case 'about':return{output:'Niro_OS is a browser workspace. This terminal controls workspace apps and performs local calculations. It has no shell, private-file, or device-management access.'};
    case 'ls':case 'apps':return{output:catalog.map(app=>`${app.id.padEnd(12)} ${app.name}`).join('\n')};
    case 'calc':
      try{return{output:String(calculate(argument))};}catch(error){return{output:error.message,error:true};}
    case 'open':{
      const query=argument.trim().replace(/^(["'])([\s\S]*)\1$/,'$2').toLowerCase();
      if(!query)return{output:'Use open <app>, for example: open notes. Type apps to see the list.',error:true};
      const exact=catalog.find(app=>app.id.toLowerCase()===query||app.name.toLowerCase()===query);
      const matches=exact?[exact]:catalog.filter(app=>app.name.toLowerCase().split(/[\s&]+/)[0]===query||app.keywords?.toLowerCase().split(/\s+/).includes(query));
      if(matches.length!==1)return{output:matches.length?`Choose a specific app ID: ${matches.map(app=>app.id).join(', ')}.`:`No workspace app matches “${argument.trim()}”. Type apps to see the list.`,error:true};
      return{output:'',action:{type:'open',app:matches[0].id,name:matches[0].name}};
    }
    default:return{output:`Unknown command: ${command}. Type help to see what this browser terminal supports.`,error:true};
  }
}

export function mount(host,ctx){
  let disposed=false,busy=false,cursor=0,draft='';
  const history=[];
  const log=el('div',{class:'terminal-log',role:'log','aria-live':'polite','aria-label':'Terminal output',tabindex:'0'});
  const input=el('input',{class:'terminal-input','aria-label':'Terminal command',placeholder:'Type help to begin',maxlength:1600,autocomplete:'off',autocapitalize:'off',spellcheck:'false'});
  const submit=el('button',{type:'submit',class:'button secondary'},'Run');
  const form=el('form',{class:'terminal-command-row'},el('span',{'aria-hidden':'true',class:'terminal-prompt'},'niro ›'),input,submit);
  function print(text,kind='output'){
    if(disposed||!text)return;
    log.append(el('pre',{class:`terminal-line terminal-${kind}`},text));
    while(log.children.length>160)log.children[0].remove();
    log.scrollTop=log.scrollHeight;
  }
  async function run(event){
    event.preventDefault();if(busy)return;
    const text=input.value.trim();if(!text)return;
    input.value='';history.push(text);if(history.length>50)history.shift();cursor=history.length;draft='';
    print(`niro › ${text}`,'command');
    const result=executeCommand(text);
    if(result.clear)log.replaceChildren();
    if(result.output)print(result.output,result.error?'error':'output');
    if(result.action){
      busy=true;submit.disabled=true;input.disabled=true;
      try{await ctx.openApp(result.action.app);print(`Opened ${result.action.name}.`);}
      catch{print('That app could not open. Try choosing it from the app library.','error');}
      finally{busy=false;submit.disabled=false;input.disabled=false;}
    }
    if(!disposed)input.focus();
  }
  function navigateHistory(event){
    if(event.isComposing||!['ArrowUp','ArrowDown'].includes(event.key)||!history.length)return;
    event.preventDefault();if(cursor===history.length)draft=input.value;
    cursor=event.key==='ArrowUp'?Math.max(0,cursor-1):Math.min(history.length,cursor+1);
    input.value=cursor===history.length?draft:history[cursor];input.setSelectionRange(input.value.length,input.value.length);
  }
  form.addEventListener('submit',run);input.addEventListener('keydown',navigateHistory);
  host.append(el('div',{class:'app-intro compact'},paragraph(welcome)),el('div',{class:'terminal-app'},log,form));
  print('Type help for commands. Use ↑ and ↓ to browse command history.');
  input.focus();
  return{onOpen(){input.focus();},destroy(){disposed=true;form.removeEventListener('submit',run);input.removeEventListener('keydown',navigateHistory);}};
}
