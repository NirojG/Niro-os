import {el,button,field,paragraph,link,requestJson,status} from '../core/dom.js';
export function mount(host){
  const input=el('input',{placeholder:'A person, a place, an idea…',maxlength:180,'aria-label':'Wikipedia search'}),submit=el('button',{type:'submit',class:'button primary'},'Explore'),form=el('form',{class:'form-row'},input,submit),result=el('div',{class:'article-result'}),info=status('Summaries and images come from Wikipedia.');let controller;
  form.addEventListener('submit',async event=>{event.preventDefault();const query=input.value.trim();if(!query)return;submit.disabled=true;info.textContent='Looking it up…';controller=new AbortController();
    try{const data=await requestJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`,{credentials:'omit',signal:controller.signal});if(!data.extract)throw new Error('No clear match yet. Try a more specific article title.');result.replaceChildren(el('span',{class:'eyebrow'},'Wikipedia summary'),el('h3',{},data.title),paragraph(data.extract,'article-text'));
      if(data.thumbnail?.source?.startsWith('https://'))result.prepend(el('img',{src:data.thumbnail.source,alt:data.title,class:'article-thumbnail',loading:'lazy',referrerpolicy:'no-referrer'}));
      if(data.content_urls?.desktop?.page?.startsWith('https://en.wikipedia.org/'))result.append(link(data.content_urls.desktop.page,'Read the full article'));
      info.textContent='Source: Wikipedia. Follow the article for references and image attribution.';
    }catch(error){info.textContent=error.name==='AbortError'?'Search stopped.':error.message;}finally{submit.disabled=false;}
  });
  host.append(el('div',{class:'app-intro'},el('h3',{},'Follow a curious thought'),paragraph('Find a quick overview, then keep reading at the source.')),form,result,info);return{destroy(){controller?.abort();}};
}
