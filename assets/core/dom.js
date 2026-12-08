export function el(tag, attrs={}, ...children){
  const node=document.createElement(tag);
  for(const [key,value] of Object.entries(attrs)){
    if(value===undefined||value===null||value===false)continue;
    if(key==='class')node.className=value;
    else if(key==='text')node.textContent=value;
    else if(key==='html')throw new Error('Use text nodes for dynamic content.');
    else if(key.startsWith('on')&&typeof value==='function')node.addEventListener(key.slice(2),value);
    else if(key==='value')node.value=value;
    else if(key==='checked')node.checked=Boolean(value);
    else node.setAttribute(key,value===true?'':String(value));
  }
  for(const child of children.flat(Infinity))if(child!==undefined&&child!==null)node.append(child instanceof Node?child:document.createTextNode(String(child)));
  return node;
}
export const button=(text,onClick,cls='button')=>el('button',{type:'button',class:cls,onclick:onClick},text);
export function field(label,input){return el('label',{class:'field'},el('span',{},label),input);}
export function status(text='',role='status'){return el('p',{class:'status',role},text);}
export function link(url,text,cls='text-link'){
  const parsed=new URL(url,location.href);
  if(!['https:','http:'].includes(parsed.protocol))throw new Error('Unsupported link.');
  return el('a',{href:parsed.href,target:'_blank',rel:'noopener noreferrer',class:cls},text);
}
export async function requestJson(url,options={}){
  const deadline=AbortSignal.timeout(24000),signals=options.signal?[options.signal,deadline]:[deadline];
  const controller=new AbortController(),forward=event=>controller.abort(event.target.reason);
  for(const signal of signals){if(signal.aborted)controller.abort(signal.reason);else signal.addEventListener('abort',forward,{once:true});}
  try{
  const response=await fetch(url,{credentials:'same-origin',...options,signal:controller.signal});
  let data;try{data=await response.json();}catch{throw new Error('This service returned an unreadable response. Please try again later.');}
  if(!response.ok){const detail=typeof data.error==='string'?data.error:data.error?.message;throw new Error(detail||`This service is unavailable right now (${response.status}).`);}
  return data;
  }finally{for(const signal of signals)signal.removeEventListener('abort',forward);}
}
export function downloadText(name,text,type='text/plain;charset=utf-8'){
  const url=URL.createObjectURL(new Blob([text],{type}));const a=el('a',{href:url,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export function paragraph(text,cls='muted'){return el('p',{class:cls},text);}
export function formRow(...children){return el('div',{class:'form-row'},...children);}
