'use strict';
const q=id=>document.getElementById(id);
const modes=['link','html','copy'];
let mode='link', active=null, lastDraft=null, attempt=0;
const demoHtml='<title>Estimate your rent by ZIP</title><meta name="description" content="Compare your rent with a local benchmark."><main><h1>Rent comparison by ZIP</h1><p>Compare a monthly rent with a published benchmark. Enter a ZIP and choose a bedroom count to see a local example.</p><label>ZIP <input type="text"></label><label>Bedrooms <select><option>1</option><option>2</option></select></label><table><caption>Illustrative comparison</caption><tr><th>Home size</th><th>Estimate</th></tr><tr><td>One bedroom</td><td>Example only</td></tr></table></main>';
const ws=s=>s?.trim().replace(/\s+/gu,' ')||'';
function activate(next, focus=false){
  if(active)active.abort();
  attempt++;
  active=null;mode=next;
  q('scan-button').disabled=false;q('audit-status').textContent='';q('results').hidden=true;
  modes.forEach(m=>{q('panel-'+m).hidden=m!==next;q('tab-'+m).setAttribute('aria-pressed',String(m===next));});
  if(focus)q(next==='link'?'url':next).focus();
}
modes.forEach(m=>q('tab-'+m).addEventListener('click',()=>activate(m)));
function extract(html){
  const t=document.createElement('template');t.innerHTML=html;
  const f=t.content;
  const get=s=>ws(f.querySelector(s)?.textContent);
  const title=get('title'),h1=get('h1'),description=ws(f.querySelector('meta[name="description" i]')?.getAttribute('content'));
  let schema=0,invalidSchema=0;
  for(const block of f.querySelectorAll('script[type="application/ld+json" i]')){
    try{const j=JSON.parse(block.textContent); if(j===null||typeof j!=='object')throw Error();schema++;}catch{invalidSchema++;}
  }
  f.querySelectorAll('script,style,title,template,noscript,[hidden],[aria-hidden="true"],svg').forEach(x=>x.remove());
  const controls=f.querySelectorAll('input:not([type="hidden" i]):not([disabled]),select:not([disabled]),textarea:not([disabled])').length;
  const tables=[...f.querySelectorAll('table')].filter(t=>t.querySelectorAll('tr').length>1).length;
  const main=f.querySelector('main')??f.querySelector('article')??f;
  const walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);
  const words=[];for(let node=walker.nextNode();node;node=walker.nextNode())words.push(node.nodeValue);
  return {title,h1,description,controls,tables,schema,invalidSchema,words:ClickShield.wordCount(words.join(' '))};
}
function pair(label,value){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;return [dt,dd];}
function paint(m,kind,url=''){
  const summary=kind==='copy'?null:ClickShield.auditSummary(m);
  q('signals').textContent=summary?summary.signals+' / 6':'Not checked';
  q('words').textContent=m.words.toLocaleString();
  q('findings').replaceChildren(...(summary?[
    pair('Title',m.title||'Not found'),pair('Main heading',m.h1||'Not found'),pair('Form controls',m.controls),pair('Tables',m.tables),pair('JSON-LD',m.schema+' valid · '+m.invalidSchema+' invalid'),pair('Description',m.description||'Not found')
  ]:[pair('Draft opening',m.title),pair('HTML signals','Not available for pasted copy')]).flat());
  const tips=summary?summary.tips:['Put the main answer near the start.','Add original examples or an actual tool if readers need more than a summary.'];
  q('recommendations').replaceChildren(...tips.map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));
  q('results').hidden=false;
  q('audit-status').textContent=kind==='link'?'Audited the HTML returned for '+url+'.':kind==='copy'?'Draft text checked.':'Pasted HTML checked.';
  if(!q('topic').value && (m.h1||m.title))q('topic').value=(m.h1||m.title).slice(0,140);
  if(url&&!q('schema-url').value)q('schema-url').value=url;
}
q('demo').addEventListener('click',()=>{
  activate('html');q('html').value=demoHtml;paint(extract(demoHtml),'html');
  q('topic').value='Rent comparison by ZIP';q('answer').value='';q('feature').value='lookup';generate();
  q('audit-status').textContent='Sample audit loaded. See the findings here and the sample title drafts in Rewrite.';
});
q('scan').addEventListener('submit',async ev=>{
  ev.preventDefault();const kind=mode, id=++attempt;
  q('results').hidden=true;q('audit-status').textContent='';
  if(kind==='copy'||kind==='html'){
    const s=q(kind).value.trim();
    if(!s){q('audit-status').textContent='Paste '+(kind==='html'?'HTML':'your draft')+' first.';return;}
    if(kind==='copy') paint({title:s.split(/\r?\n/)[0].slice(0,150),words:ClickShield.wordCount(s)},kind);
    else paint(extract(s),kind);
    return;
  }
  let url;
  try{url=ClickShield.publicUrl(q('url').value.trim());}catch{q('audit-status').textContent='Enter a public HTTPS page URL without credentials or a custom port.';return;}
  const controller=new AbortController();active=controller;
  const timer=setTimeout(()=>controller.abort(),9000);
  q('scan-button').disabled=true;q('audit-status').textContent='Fetching page HTML…';
  try{
    const r=await fetch(url,{mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
    if(!r.ok || !/text\/html|application\/xhtml\+xml/i.test(r.headers.get('content-type')||''))throw Error();
    const reader=r.body?.getReader();if(!reader)throw Error();
    const decoder=new TextDecoder();let html='',bytes=0;
    try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>1500000)throw Error();html+=decoder.decode(value,{stream:true});}html+=decoder.decode();}finally{await reader.cancel().catch(()=>{});}
    if(!html.trim())throw Error();
    if(id===attempt)paint(extract(html),kind,url.href);
  }catch{
    if(id===attempt)q('audit-status').textContent='Couldn’t read this URL directly. The site may block browser requests, redirect, or return a non-HTML page. Choose Paste HTML to run the same checks.';
  }finally{
    clearTimeout(timer);if(id===attempt){active=null;q('scan-button').disabled=false;}
  }
});
async function copyText(s){
  try{await navigator.clipboard.writeText(s);q('rewrite-status').textContent='Copied.';}catch{q('rewrite-status').textContent='Clipboard access is unavailable. Select and copy the text instead.';}
}
function generate(){
  try{
    lastDraft=ClickShield.draft(q('topic').value,q('answer').value,q('feature').value);
    q('rewrite-status').textContent='';
    q('titles').replaceChildren(...lastDraft.titles.map(({text,length},i)=>{
      const row=document.createElement('div'),box=document.createElement('div'),count=document.createElement('small'),btn=document.createElement('button');
      row.className='result-title';box.textContent=text;count.textContent=length+' characters';box.append(count);
      btn.type='button';btn.className='outline small';btn.textContent='Copy';btn.setAttribute('aria-label','Copy title '+(i+1));btn.addEventListener('click',()=>copyText(text));
      row.append(box,btn);return row;
    }));
    q('hook').textContent=lastDraft.hook;
    q('json').textContent='';q('schema').hidden=true;
    if(q('schema-url').value.trim()){
      try{q('json').textContent=ClickShield.webPage(q('topic').value,q('schema-url').value.trim());q('schema').hidden=false;}
      catch{q('rewrite-status').textContent='Drafts generated. Enter a valid public HTTPS URL to include JSON-LD.';}
    }
    q('drafts').hidden=false;
  }catch(e){q('rewrite-status').textContent=e.message;q('drafts').hidden=true;}
}
q('rewrite-form').addEventListener('submit',ev=>{ev.preventDefault();generate();});
q('copy-hook').addEventListener('click',()=>{if(lastDraft)copyText(lastDraft.hook);});
q('copy-json').addEventListener('click',()=>copyText(q('json').textContent));
