// Decorative first-session introduction. It never waits for a network request.
export function showOpening(){
  const screen=document.querySelector('#opening-screen');if(!screen)return;
  try{if(sessionStorage.getItem('niro.opened'))return;sessionStorage.setItem('niro.opened','1');}catch{/* Session storage is optional. */}
  const skip=document.querySelector('#skip-opening');
  let timer;
  const finish=()=>{clearTimeout(timer);screen.hidden=true;skip?.removeEventListener('click',finish);document.removeEventListener('keydown',escape);};
  const escape=event=>{if(event.key==='Escape')finish();};
  screen.hidden=false;skip?.addEventListener('click',finish);document.addEventListener('keydown',escape);
  // The markup is hidden by default, so failed/disabled JavaScript cannot cover the UI.
  timer=setTimeout(finish,matchMedia('(prefers-reduced-motion: reduce)').matches?120:850);
}
