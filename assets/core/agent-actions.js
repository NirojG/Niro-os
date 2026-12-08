export const APP_ALIASES={'app-term':'terminal','app-terminal':'terminal','app-assistant':'assistant','app-code':'code','app-vision':'vision','app-wiki':'wiki','app-calc':'calc','app-chat':'chat','app-meet':'meet','app-files':'files','app-settings':'settings','app-sysmon':'sysmon','app-crypto':'crypto','app-weather':'weather','app-notes':'notes','app-notepad':'notes','app-tasks':'tasks','app-focus':'focus'};
export function parseActions(reply){
  if(typeof reply!=='string')throw new Error('The assistant returned an invalid answer.');
  const actions=[];
  const text=reply.replace(/<SYS_ACTION>([\s\S]*?)<\/SYS_ACTION>/g,(_,raw)=>{
    try{const action=JSON.parse(raw.trim());if(['OPEN_APP','CLOSE_APP'].includes(action.cmd)&&Object.hasOwn(APP_ALIASES,action.arg)&&actions.length<4)actions.push({type:action.cmd==='OPEN_APP'?'open':'close',app:APP_ALIASES[action.arg]});}catch{/* Ignore malformed model commands; never execute arbitrary code. */}
    return '';
  }).trim();
  return {text,actions};
}
