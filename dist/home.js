'use strict';
(function(){
const q=id=>document.getElementById(id);
const ws=s=>String(s??'').replace(/\s+/gu,' ').trim();
const SAMPLE_HTML='<!doctype html><html><head><title>Rent by ZIP Code | Rentwise</title><meta name="description" content="Rent info."></head><body><main><h1>Am I overpaying rent in my ZIP code?</h1><p>Compare your rent with similar units in your neighborhood. Look at bedroom count, amenities and recent listings to see whether your rent is fair.</p><h2>Look at similar units</h2><p>Rents vary by building age, size and location, and a quick comparison can show where you stand against nearby listings in your area.</p><h2>Check recent listings</h2><p>Recent listings give a better picture than old averages, so check at least five comparable units before you decide whether to renew your lease or look elsewhere.</p></main></body></html>';
let busy=false;
function el(tag,props,...kids){const e=document.createElement(tag);if(props)for(const [k,v] of Object.entries(props)){if(k==='class')e.className=v;else if(k==='text')e.textContent=v;else e.setAttribute(k,v);}for(const c of kids.flat())if(c!=null)e.append(c);return e;}
function setStatus(msg,err){const s=q('status');s.textContent=msg;s.classList.toggle('err',!!err);}
async function copy(text,btn){
  let ok=false;
  try{await navigator.clipboard.writeText(text);ok=true;}catch{
    const t=el('textarea',{'aria-hidden':'true'});t.value=text;t.style.cssText='position:fixed;left:-9999px';document.body.append(t);t.select();try{ok=document.execCommand('copy');}catch{}t.remove();
  }
  const old=btn.dataset.label||btn.textContent;btn.dataset.label=old;
  btn.textContent=ok?'Copied':'Press Ctrl/Cmd+C';setTimeout(()=>{btn.textContent=old;},1600);
}
function cpBtn(text,label){const b=el('button',{type:'button',class:'cp',text:label||'Copy'});b.addEventListener('click',()=>copy(text,b));return b;}
/* ---------- parsing ---------- */
const NOISE='script,style,noscript,template,svg,nav,header,footer,aside,[hidden],[aria-hidden="true"]';
function parse(html,url,mode){
  const t=document.createElement('template');t.innerHTML=html;const f=t.content;
  const get=s=>ws(f.querySelector(s)?.textContent);
  const title=get('title');
  const description=ws(f.querySelector('meta[name="description" i]')?.getAttribute('content'));
  const h1s=[...f.querySelectorAll('h1')].map(x=>ws(x.textContent)).filter(Boolean);
  let schema=0,invalidSchema=0;
  for(const b of f.querySelectorAll('script[type="application/ld+json" i]')){try{const j=JSON.parse(b.textContent);if(j===null||typeof j!=='object')throw 0;schema++;}catch{invalidSchema++;}}
  const root=f.querySelector('main')||f.querySelector('article')||f.querySelector('[role="main"]')||f.querySelector('body')||f;
  const scope=root.cloneNode(true);
  scope.querySelectorAll(NOISE).forEach(x=>x.remove());
  const skipForm=/subscribe|newsletter|sign.?up|log.?in|login|comment|cookie|consent/i;
  const controls=[...scope.querySelectorAll('input,select,textarea')].filter(c=>{
    const type=(c.getAttribute('type')||'text').toLowerCase();
    if(c.disabled||['hidden','submit','button','image','reset','email','password','file'].includes(type))return false;
    const form=c.closest('form');
    return !(form&&skipForm.test((form.id||'')+' '+(form.className||'')+' '+(form.getAttribute('action')||'')+' '+(form.getAttribute('aria-label')||'')));
  }).length;
  const tables=[...scope.querySelectorAll('table')].filter(x=>x.querySelectorAll('tr').length>2).length;
  const lists=[...scope.querySelectorAll('ol')].filter(x=>x.querySelectorAll('li').length>=3).length;
  const h2s=[...scope.querySelectorAll('h2')].map(x=>ws(x.textContent)).filter(Boolean);
  const paragraphs=[...scope.querySelectorAll('p')].map(x=>ws(x.textContent)).filter(x=>x.length>=40).slice(0,4);
  const text=ws(scope.textContent);
  return {url,mode,title,description,h1:h1s[0]||'',h1Count:h1s.length,paragraphs,h2s,controls,tables,lists,schema,invalidSchema,words:ClickOptimize.words(text)};
}
function parseCopy(text){
  const lines=text.replace(/\r/g,'').split('\n');
  const first=lines.findIndex(l=>l.trim());
  const title=ws(lines[first]||'').slice(0,160);
  const rest=lines.slice(first+1).join('\n').trim();
  let paras=rest.split(/\n\s*\n/).map(ws).filter(x=>x.length>=30);
  if(!paras.length&&rest)paras=[ws(rest)];
  const allText=ws(text);
  return {url:'',mode:'copy',title,description:'',h1:title,h1Count:1,paragraphs:paras.slice(0,4),h2s:[],controls:0,tables:0,lists:0,schema:0,invalidSchema:0,words:ClickOptimize.words(allText)};
}
/* ---------- rendering ---------- */
const STRONG='Already strong — no change needed';
function keepBlk(label,text,extra){const b=ws(text);return el('div',{class:'blk kept'},el('h3',{text:label}),el('div',{class:'keepcard'},el('div',{class:'keephead'},el('span',{class:'t',text:'Current'+(b&&extra?' · '+[...b].length+' characters':'')}),el('span',{class:'seo strong',text:STRONG})),el('p',b?{text:b}:{class:'none',text:'Not found on the page'})));}
function ba(label,before,after,extra,tags){
  const b=ws(before);
  return el('div',{class:'blk'},el('h3',{text:label}),el('div',{class:'ba'},
    el('div',{class:'cell before'},el('span',{class:'t',text:'Before'+(b&&extra?' · '+[...b].length+' characters':'')}),el('p',b?{text:b}:{class:'none',text:'Not found on the page'})),
    el('div',{class:'cell after'},el('div',{class:'afterhead'},el('span',{class:'t',text:'After'+(extra?' · '+[...after].length+' characters':'')}),(tags||[]).map(x=>el('span',{class:'seo'+(x.ok===false?' warn':''),text:x.text}))),el('p',{text:after}),cpBtn(after))));
}
function render(r){
  const res=q('results');res.replaceChildren();
  const cls=r.risk==='High'?'high':r.risk==='Medium'?'mid':'low';
  const sum=el('div',{class:'summary'},
    r.score==null?null:el('div',{class:'score '+cls,'aria-label':'Click score '+r.score+' out of 100'},el('div',null,String(r.score),el('small',{text:'/100'}))),
    el('div',null,el('span',{class:'badge '+cls,text:r.mode==='copy'?'Text only':r.risk+' AI-summary risk'}),el('p',{text:r.verdict}),
      el('ul',{class:'sigs','aria-label':'Signals'},r.signals.map(s=>el('li',{class:s.ok?'ok':'no',text:s.label})))));
  const all=el('button',{type:'button',class:'copyall',text:'Copy full edited version'});all.addEventListener('click',()=>copy(r.markdown,all));
  const S=r.seo||null;
  const K=Object.assign({title:!!r.edit.titleKeep,meta:false,h1:false,intro:false},r.edit.keep||{});
  const alts=el('div',{class:'alts'},r.edit.alts.map((a,i)=>el('div',{class:'alt'},el('span',{class:'alttext',text:a}),el('div',{class:'altfoot'},el('span',{class:'seo'+(S&&!S.titleAlts[i].keywordPreserved?' warn':''),text:(S&&S.titleAlts[i].note)||([...a].length+' chars')}),cpBtn(a)))));
  let titleBlk;
  if(K.title) titleBlk=keepBlk('Title tag',r.before.title,true);
  else titleBlk=ba('Title tag',r.before.title,r.edit.title,true,S?[{text:S.title.note,ok:S.title.keywordPreserved}]:[]);if(!K.title&&r.edit.alts.length)titleBlk.append(el('p',{class:'t',style:'font-size:.82rem;color:#5f6368;margin-top:10px',text:r.edit.alts.length>1?'Two alternatives to test:':'Alternative to test:'}),alts);
  const h1Blk=K.h1?keepBlk('H1 and supporting line',r.before.h1,false):ba('H1 and supporting line',r.before.h1,r.edit.h1+'\n'+r.edit.support,false,S?[{text:S.h1.note,ok:S.h1.keywordPreserved}]:[]);
  const introBlk=K.intro?keepBlk('Opening copy (above the fold)',r.before.intro,false):ba('Opening copy (above the fold)',r.before.intro,r.edit.intro,false,S?[{text:S.intro.note,ok:S.intro.directAnswerKept}]:[]);
  const recs=el('ul',{class:'recs'},r.recommendations.map(x=>el('li',{class:'rec'},el('strong',{text:x.title}),el('p',{text:x.detail}),x.copy?el('pre',{text:x.copy}):null,x.copy?cpBtn(x.copy):null)));
  const heading=el('div',{class:'hwrap'},el('h2',{id:'rh',tabindex:'-1',text:'Edited version — ready to paste'}),S?el('p',{class:'kwline'},'Primary keyword locked: ',el('strong',{text:'“'+S.keyword+'”'})):null);
  res.append(sum,el('div',{class:'actions'},heading,all),
    K.meta?keepBlk('Meta description',r.before.description,true):ba('Meta description',r.before.description,r.edit.description,true,S?[{text:S.meta.note,ok:S.meta.keywordPreserved}]:[]),titleBlk,h1Blk,introBlk,
    el('div',{class:'blk'},el('h3',{text:'Copy and content recommendations'}),recs),
    el('p',{class:'note',text:'This is a structural check of the page’s HTML plus copy templates built from your own text. It does not measure rankings, AI Overviews or click-through rate, and any claim you add (a tool, table or date) should be true on your page.'}));
  // reorder: meta first, title second is odd; put title first
  const blocks=[...res.querySelectorAll('.blk')];
  const title=blocks.find(b=>b.querySelector('h3').textContent==='Title tag');const meta=blocks.find(b=>b.querySelector('h3').textContent==='Meta description');
  if(title&&meta)res.insertBefore(title,meta);
  document.body.classList.add('has-results');res.hidden=false;
  heading.focus({preventScroll:true});res.scrollIntoView({block:'start'});
  window.scrollTo({top:0,behavior:'auto'});
}
/* ---------- flows ---------- */
function showFallback(msg){
  setStatus(msg+' Paste the page’s HTML or text below instead.',true);
  const alt=q('alt');alt.hidden=false;q('toggle').setAttribute('aria-expanded','true');q('paste').focus();
}
function normalizeUrl(raw){
  let s=raw.trim();if(!s)throw Error('Enter a page URL first.');
  if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(s))s='https://'+s;
  s=s.replace(/^http:\/\//i,'https://');
  try{return ClickShield.publicUrl(s);}catch{throw Error('Enter a public page URL, like https://example.com/page.');}
}
async function runUrl(raw){
  if(busy)return;
  let url;try{url=normalizeUrl(raw);}catch(e){setStatus(e.message,true);return;}
  q('url').value=url.href;busy=true;q('go').disabled=true;setStatus('Fetching '+url.hostname+' and writing your edits…');
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),14000);
  try{
    const r=await fetch('/api/fetch?url='+encodeURIComponent(url.href),{signal:ctrl.signal,credentials:'omit'});
    let data=null;try{data=await r.json();}catch{}
    if(!r.ok||!data||!data.html){showFallback((data&&data.error)||'Couldn’t read that page.');return;}
    if(/<title>\s*(just a moment|attention required|access denied|are you a robot)/i.test(data.html)||/cf-chl-|challenge-platform/i.test(data.html.slice(0,60000))&&data.html.length<40000){showFallback('That site is showing a bot check.');return;}
    const page=parse(data.html,data.url||url.href,'url');
    if(page.words<40&&!page.title){showFallback('That page has almost no readable HTML (it may build itself with JavaScript).');return;}
    setStatus('');render(ClickOptimize.analyze(page));
    try{history.replaceState(null,'','?url='+encodeURIComponent(url.href));}catch{}
    if(page.words<60)setStatus('Note: very little text was found in the page’s HTML; if it loads content with JavaScript, paste the rendered HTML for better edits.');
  }catch(e){showFallback(e&&e.name==='AbortError'?'The site took too long to respond.':'Couldn’t read that page.');}
  finally{clearTimeout(timer);busy=false;q('go').disabled=false;}
}
function runPaste(){
  const s=q('paste').value.trim();
  if(!s){setStatus('Paste some HTML or text first.',true);return;}
  const isHtml=/^\s*<(!doctype|html|head|body|title|meta|main|article|div|section|h1|p)\b/i.test(s);
  setStatus('');
  render(ClickOptimize.analyze(isHtml?parse(s,'','html'):parseCopy(s)));
}
function runSample(){q('url').value='';setStatus('');render(ClickOptimize.analyze(parse(SAMPLE_HTML,'https://example.com/rent-by-zip','html')));}
q('f').addEventListener('submit',e=>{e.preventDefault();if(!q('alt').hidden&&!q('url').value.trim()&&q('paste').value.trim())runPaste();else runUrl(q('url').value);});
q('gopaste').addEventListener('click',runPaste);
q('toggle').addEventListener('click',()=>{const a=q('alt');a.hidden=!a.hidden;q('toggle').setAttribute('aria-expanded',String(!a.hidden));if(!a.hidden)q('paste').focus();});
q('chips').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.sample)runSample();else if(b.dataset.url)runUrl(b.dataset.url);});
if(innerWidth<480)q('url').placeholder='Paste your page URL';
const initial=new URLSearchParams(location.search).get('url');
if(initial){q('url').value=initial;runUrl(initial);}
})();
