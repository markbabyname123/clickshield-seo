(function(root){
'use strict';
const FENCE=String.fromCharCode(96).repeat(3);
const ws=s=>String(s??'').replace(/\s+/gu,' ').trim();
const len=s=>[...String(s)].length;
const words=s=>(String(s).match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)??[]).length;
const strip=s=>ws(s).replace(/[\s?.!:;,–—-]+$/u,'');
function clip(s,max){
  s=ws(s);if(len(s)<=max)return s;
  const a=[...s].slice(0,max).join(''),i=a.lastIndexOf(' ');
  return (i>max*0.6?a.slice(0,i):a).replace(/[\s,;:–—-]+$/u,'');
}
function sentences(s){return (ws(s).match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/gu)??[]).map(ws).filter(Boolean);}
function hostOf(u){try{return new URL(u).hostname.replace(/^www\./,'');}catch{return '';}}
function splitTitle(t){return ws(t).split(/\s+(?:\||–|—|·|•|»|-)\s+/u).map(ws).filter(Boolean);}
function overlap(a,b){const A=new Set(a.toLowerCase().match(/[\p{L}\p{N}]+/gu)??[]);let n=0;for(const w of b.toLowerCase().match(/[\p{L}\p{N}]+/gu)??[])if(A.has(w))n++;return n;}
function topicOf(p){
  const h1=strip(p.h1),parts=splitTitle(p.title).map(strip);
  const host=hostOf(p.url).split('.')[0].toLowerCase().replace(/[^a-z0-9]/g,'');
  const isBrand=x=>host.length>3&&x.toLowerCase().replace(/[^a-z0-9]/g,'').includes(host)&&x.length<40&&parts.length>1;
  const nonBrand=parts.filter(x=>!isBrand(x));
  let topic='';
  if(h1&&len(h1)<=90)topic=h1;
  else if(nonBrand.length)topic=nonBrand.slice().sort((a,b)=>len(b)-len(a))[0];
  else topic=parts[0]||hostOf(p.url)||'';
  if(len(topic)>90)topic=clip(topic,90);
  let brand='';
  if(parts.length>1){
    const rest=parts.filter(x=>overlap(x,topic)===0);
    brand=rest.sort((a,b)=>len(a)-len(b))[0]||'';
    if(len(brand)>28)brand='';
  }
  return {topic,brand};
}
const TOOL_WORDS=[['calculator','Calculator'],['converter','Converter'],['estimator','Estimator'],['generator','Generator'],['checker','Checker'],['finder','Finder'],['lookup','Lookup'],['tracker','Tracker'],['chart','Chart'],['planner','Planner'],['quiz','Quiz']];
function detectKind(p,topic){
  const tl=topic.toLowerCase(),low=(topic+' '+ws(p.title)).toLowerCase();
  const word=TOOL_WORDS.find(([k])=>tl.includes(k))||TOOL_WORDS.find(([k])=>low.includes(k));
  if(p.controls>0)return {kind:'tool',label:word?word[1]:'Interactive Tool',word:!!word};
  if(p.tables>0)return {kind:'table',label:word?word[1]:'Comparison Table',word:!!word,ref:!!word};
  if(p.lists>0)return {kind:'checklist',label:'Checklist',word:false};
  return {kind:'none',label:'',word:!!word};
}
function titleSet(topic,brand,k){
  const T=topic,MAX=60;
  const sfx={
   tool:[': Try It With Your Own Numbers',': Instant Result for Your Numbers',': Plug In Your Own Inputs',': Try It With Your Numbers',': Your Result, Instantly',': Try the '+k.label],
   table:k.ref?[': Look Up Your Exact Number',': Find Yours in Seconds',': Quick Lookup and Full Table',': The Full Table']:[': Side-by-Side Comparison',': Compare Your Options',': See How the Numbers Differ',': Compared'],
   checklist:[': A Step-by-Step Checklist',': What to Do, in Order',': Follow the Steps',': A Checklist'],
   none:[': What to Know Before You Decide',': What to Know',': The Details a Quick Answer Leaves Out',': Beyond the Quick Answer',': A Practical Guide']
  }[k.kind];
  const list=[];
  for(const s of sfx){const x=T+s;if(len(x)<=MAX&&!list.includes(x)&&list.length<3)list.push(x);}
  for(const s of sfx){
    if(list.length>=3)break;
    const c=clip(T,MAX-len(s));if(len(c)<18)continue;
    const x=c+s;if(!list.includes(x))list.push(x);
  }
  while(list.length<3){const x=clip(T,MAX-12)+': '+['Guide','Overview','Explained'][list.length];if(!list.includes(x))list.push(x);else break;}
  if(brand&&len(list[0]+' | '+brand)<=MAX+3)list[0]=list[0]+' | '+brand;
  return list;
}
function descSet(p,topic,k){
  const cands=[sentences(p.description||'')[0],sentences(p.paragraphs[0]||'')[0]].map(x=>x||'');
  const first=cands.find(x=>len(x)>=35&&len(x)<=112)||'';
  const base=first?strip(first):'';
  const cta={tool:'Enter your own numbers for an instant result.',table:k.ref?'Find your exact figure in the full table.':'Compare the options side by side in one table.',checklist:'Follow the step-by-step checklist.',none:'See what the quick answer leaves out and who it applies to.'}[k.kind];
  let d=(base||topic)+'. '+cta;
  if(len(d)>158)d=clip(topic,70)+'. '+cta;
  if(len(d)>158)d=clip(d,154).replace(/[.,;:\s]+$/u,'')+'.';
  return d;
}
function introSet(p,topic,k){
  const sents=sentences(p.paragraphs.slice(0,2).join(' '));
  let lead=sents.find(s=>len(s)>=25&&len(s)<=170)||'';
  lead=lead?lead.replace(/[.!?]+$/u,'').trim():topic+' depends on details a general answer can’t cover';
  lead=lead[0].toUpperCase()+lead.slice(1);
  const lab=(k.label||'tool').toLowerCase();
  const inside=p.h2s.filter(h=>len(h)<=60).slice(0,3);
  const listText=inside.length>1?inside.slice(0,-1).join(', ')+' and '+inside[inside.length-1]:inside[0]||'';
  const s2={
   tool:'Use the '+lab+' on this page to see the result for your own numbers — a general answer can’t account for your situation.',
   table:k.ref?'Find your exact figure in the table on this page instead of settling for a rounded average.':'The table on this page puts the options side by side so you can see where they differ and which one fits your situation.',
   checklist:'Work through the steps in order and note anything still missing before you move on.',
   none:listText?'A quick answer can’t cover everything here: '+listText+'.':'A quick answer can’t show who this applies to or where the details change — that’s what the rest of this page covers.'
  }[k.kind];
  return {text:lead+'. '+s2,support:{tool:'Enter your numbers to see your own result — not just the average.',table:k.ref?'Find your exact figure — not a rounded average.':'Compare the options side by side before you decide.',checklist:'Follow the steps in order and track what’s still missing.',none:'The short answer first, then the details that change it.'}[k.kind]};
}
function jsonLd(title,desc,url){
  const o={'@context':'https://schema.org','@type':'WebPage',name:title};
  if(desc)o.description=desc;
  if(url)o.url=url;
  return JSON.stringify(o,null,2).replace(/</g,'\\u003c');
}
function suggestFeature(topic){
  const t=topic.toLowerCase();
  if(/\b(cost|price|rent|rate|tax|loan|salary|pay|calorie|calories|mortgage|payment|worth|how much|budget|save|interest|convert|conversion|grams|cups)\b/.test(t))return 'calc';
  if(/\b(vs|versus|best|compare|comparison|top|review|reviews|alternatives|cheapest)\b/.test(t))return 'table';
  if(/\b(how to|steps|guide|setup|set up|checklist|plan|template)\b/.test(t))return 'list';
  return 'data';
}
function recommendations(p,topic,k,edit){
  const out=[];
  const tl=len(ws(p.title)),dl=len(ws(p.description));
  const rich=p.mode==='html'||p.mode==='url';
  if(rich){
    if(!ws(p.title))out.push({pri:1,title:'Add a title tag',detail:'No title was found. Use the recommended title above.',copy:edit.title});
    else if(tl>65)out.push({pri:3,title:'Shorten the title tag',detail:'Your title is '+tl+' characters and is likely to be cut off in results. The recommended edit is '+len(edit.title)+'.',copy:edit.title});
    else if(tl<25)out.push({pri:3,title:'Make the title more specific',detail:'Your title is only '+tl+' characters. Say what the reader gets, not just the topic.',copy:edit.title});
    if(!dl)out.push({pri:1,title:'Add a meta description',detail:'None found. Search engines may write their own, which usually just restates the topic.',copy:edit.description});
    else if(dl<70||dl>165)out.push({pri:3,title:'Rewrite the meta description',detail:'It is '+dl+' characters; aim for roughly 90–155 and end on what the reader can do.',copy:edit.description});
    if(!ws(p.h1))out.push({pri:2,title:'Add one clear H1',detail:'No H1 found. Use the topic as the H1 with a supporting line under it.',copy:edit.h1+'\n'+edit.support});
    else if(p.h1Count>1)out.push({pri:3,title:'Use a single H1',detail:'Found '+p.h1Count+' H1 headings. Keep one for the topic and turn the rest into H2s.'});
  }
  if(k.kind==='none'){
    const s=suggestFeature(topic),T=topic;
    const rec={
     calc:{title:'Add something a summary can’t do: a calculator or worked examples',detail:'This page has no interactive element. A summary can state an average; it can’t compute the reader’s own number. Even three worked examples with the formula and assumptions give readers a reason to click through.',copy:'Try it with your own numbers: enter your values below to see your result for '+T.toLowerCase()+'. Assumptions: [list them]. Last verified: [date].'},
     table:{title:'Add a comparison table with your own verdicts',detail:'Summaries list options; they rarely show a consistent, sourced side-by-side. Add a table with the same criteria for every option and a plain “best for” verdict.',copy:'Option | Price / cost | Best for | Watch out for | Source (date)\n[Option A] | [ ] | [ ] | [ ] | [ ]\n[Option B] | [ ] | [ ] | [ ] | [ ]\n[Option C] | [ ] | [ ] | [ ] | [ ]'},
     list:{title:'Add a checklist or template readers can use',detail:'A summary can describe the steps; it can’t give readers something to follow and keep. Add a numbered checklist, one completed example, and a blank copy to download.',copy:'Step | What to do | What good looks like | Common mistake\n1 | [ ] | [ ] | [ ]\n2 | [ ] | [ ] | [ ]\n3 | [ ] | [ ] | [ ]'},
     data:{title:'Add one piece of original proof',detail:'If the page only restates what any summary can say, there is little reason to click. Add something only you have: your own data, a test result, or a worked example.',copy:'What we found: [one specific result, with the source, date and sample size]. How we checked: [method]. Where this doesn’t apply: [limitation].'}
    }[s];
    out.push(Object.assign({pri:1},rec));
  }
  if(k.kind==='tool'||k.kind==='table'){
    out.push({pri:4,title:'Show assumptions and a “last verified” line next to the result',detail:'Results earn more trust — and a reason to come back — when the inputs, source and date are visible.',copy:'Assumptions: [list the inputs and rounding]. Source: [link]. Last verified: [date]. Estimate only — not professional advice.'});
  }
  const first=ws(p.paragraphs[0]||'');
  if(first&&words(first)>70)out.push({pri:3,title:'Tighten the opening paragraph',detail:'The first paragraph is '+words(first)+' words. Lead with the answer in 1–2 sentences, then give the next step — see the opening copy edit above.'});
  if(p.mode!=='copy'&&p.h2s.length<2&&p.words>250)out.push({pri:4,title:'Break the page up with descriptive subheads',detail:'Only '+p.h2s.length+' subhead(s) found. Add H2s that name what the reader gets.',copy:'Who this applies to\nHow we calculated it\nWhen the answer changes'});
  if(p.mode!=='copy'&&p.words<250)out.push({pri:3,title:'Add substance beyond the headline answer',detail:'Only about '+p.words+' words of main content were found. Add examples, edge cases or the data behind the answer.'});
  if(rich){
    if(!p.schema&&!p.invalidSchema)out.push({pri:3,title:'Add WebPage JSON-LD (ready to paste)',detail:'No structured data found. This describes the page accurately; it doesn’t promise any rich result or AI Overview treatment. Place it in the head inside a script tag of type application/ld+json.',copy:edit.jsonld});
    else if(p.invalidSchema)out.push({pri:2,title:'Fix invalid JSON-LD',detail:p.invalidSchema+' structured-data block(s) failed to parse. Check commas and quotes.'});
  }
  out.push({pri:5,title:'Add a clear next step after the answer',detail:'End the opening section with one action that leads deeper, so the click has a purpose.',copy:k.kind==='tool'?'Ready to go further? Change one input above and compare the result.':'Next: see how this applies to your situation — [link to your calculator, table or checklist].'});
  return out.sort((a,b)=>a.pri-b.pri).slice(0,7);
}
function analyze(input){
  const p=Object.assign({url:'',title:'',description:'',h1:'',h1Count:input&&input.h1?1:0,paragraphs:[],h2s:[],controls:0,tables:0,lists:0,schema:0,invalidSchema:0,words:0,mode:'html'},input||{});
  p.paragraphs=p.paragraphs.map(ws).filter(Boolean);p.h2s=p.h2s.map(ws).filter(Boolean);
  const {topic:topic0,brand}=topicOf(p);
  const topic=topic0||'This page';
  const k=detectKind(p,topic);
  const titles=titleSet(topic,brand,k);
  const intro=introSet(p,topic,k);
  const edit={title:titles[0],alts:titles.slice(1),description:descSet(p,topic,k),h1:topic,support:intro.support,intro:intro.text,jsonld:''};
  edit.jsonld=jsonLd(edit.title,edit.description,/^https?:/.test(p.url)?p.url:'');
  const fp=ws(p.paragraphs[0]||'');
  const sig=[];
  const add=(label,ok,pts,html=true)=>sig.push({label,ok:!!ok,pts,html});
  add('Title tag (25–65 characters)',len(ws(p.title))>=25&&len(ws(p.title))<=65,10);
  add('Meta description (70–165 characters)',len(ws(p.description))>=70&&len(ws(p.description))<=165,10);
  add('Single clear H1',!!ws(p.h1)&&p.h1Count<=1,5);
  add('Interactive tool or calculator',p.controls>0,25);
  add('Comparison table',p.tables>0,10);
  add('Step list or checklist',p.lists>0,5);
  add('Valid structured data',p.schema>0&&!p.invalidSchema,5);
  add('Substantial content (300+ words)',p.words>=300,10,false);
  add('Descriptive subheads (2+)',p.h2s.length>=2,5,false);
  add('Specific numbers or data in the opening',/\d/.test(p.paragraphs.slice(0,2).join(' ')),5,false);
  add('Opening gets to the point (70 words or fewer)',!!fp&&words(fp)<=70,10,false);
  const used=p.mode==='copy'?sig.filter(s=>!s.html):sig;
  const max=used.reduce((a,s)=>a+s.pts,0),got=used.filter(s=>s.ok).reduce((a,s)=>a+s.pts,0);
  const score=p.mode==='copy'?null:Math.round(100*got/max);
  const risk=k.kind==='tool'?'Lower':k.kind==='none'?'High':'Medium';
  let verdict;
  if(p.mode==='copy')verdict='Draft text checked. Paste the page HTML for a full score; these edits use your text only.';
  else if(risk==='High')verdict='High AI-summary risk: no tool, table or checklist was found, so a summary can likely answer most of the query without a click. Click score '+score+'/100.';
  else if(risk==='Medium')verdict='Medium AI-summary risk: the '+(k.label||'page content').toLowerCase()+' gives readers something to click for, but the copy doesn’t say so yet. Click score '+score+'/100.';
  else verdict='Lower AI-summary risk: readers can do something here that a summary can’t. Make sure the title, meta and intro say so. Click score '+score+'/100.';
  const result={topic,kind:k.kind,kindLabel:k.label,risk,score,verdict,signals:used.map(s=>({label:s.label,ok:s.ok})),
    before:{title:ws(p.title),description:ws(p.description),h1:ws(p.h1),intro:clip(p.paragraphs.slice(0,2).join(' '),420)},
    edit,recommendations:recommendations(p,topic,k,edit),mode:p.mode,url:p.url};
  result.markdown=toMarkdown(result);
  return result;
}
function toMarkdown(r){
  const L=[];
  L.push('# Click-optimized copy for '+(r.url||r.topic),'');
  L.push('## Title tag',r.edit.title,'','Alternatives:',...r.edit.alts.map(a=>'- '+a),'');
  L.push('## Meta description',r.edit.description,'');
  L.push('## H1 and supporting line','# '+r.edit.h1,r.edit.support,'');
  L.push('## Opening copy',r.edit.intro,'');
  L.push('## Recommendations');
  r.recommendations.forEach((x,i)=>{L.push((i+1)+'. **'+x.title+'** — '+x.detail);if(x.copy)L.push('   '+FENCE,'   '+x.copy.split('\n').join('\n   '),'   '+FENCE);});
  return L.join('\n');
}
const api={analyze,topicOf,detectKind,sentences,words};
if(typeof module!=='undefined')module.exports=api;else root.ClickOptimize=api;
})(globalThis);
