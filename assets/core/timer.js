export function remainingSeconds(timer,now=Date.now()){
  if(timer.end!==null&&Number.isFinite(timer.end))return Math.max(0,Math.ceil((timer.end-now)/1000));
  return Math.max(0,Number(timer.remaining)||0);
}
export function formatTime(seconds){const safe=Math.max(0,Math.ceil(seconds));return `${String(Math.floor(safe/60)).padStart(2,'0')}:${String(safe%60).padStart(2,'0')}`;}
