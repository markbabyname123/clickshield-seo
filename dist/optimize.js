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
const splitKeep=t=>ws(t).split(/\s+(?:\||–|—|·|•|»)\s+|\s+-\s+/u).map(ws).filter(Boolean);
const DESC_WORDS=/\b(calculators?|converters?|charts?|guides?|tools?|trackers?|finders?|weight|volume|kitchen|free|online|lists?|directory|directories|roundups?|estimators?|generators?|checkers?|planners?|quiz|lookups?|reviews?|comparison|comparisons|tips|how|best|cheap|near|vs|tutorial|examples?|templates?|prices?|costs?|rates?)\b/i;
// A trailing segment is a brand only if it looks like a site/brand name: matches the hostname,
// or is short (<=3 words) and contains no descriptive SEO terms.
function brandOk(x,host){
  const n=x.toLowerCase().replace(/[^a-z0-9]/g,''),h=(host||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const wc=x.split(/\s+/).filter(Boolean).length;
  if(!n||x.length>32||wc>4)return false;
  if(h.length>2&&(n===h||h.includes(n)||n.includes(h)))return !DESC_WORDS.test(x)||n===h||h.includes(n);
  return wc<=3&&!DESC_WORDS.test(x)&&!/\d{4}/.test(x);
}
const SEP_RE=/\s+(?:\||–|—|·|•|»|-)\s+/gu;
function stripBrand(text,host){
  const t=ws(text),parts=[],seps=[];let last=0,m;SEP_RE.lastIndex=0;
  while((m=SEP_RE.exec(t))){parts.push(t.slice(last,m.index).trim());seps.push(m[0]);last=m.index+m[0].length;}
  parts.push(t.slice(last).trim());
  let brand='',brandSep='';
  while(parts.length>1&&brandOk(parts[parts.length-1],host)){brand=parts.pop();brandSep=seps.pop();}
  let core=parts[0]||'';for(let i=1;i<parts.length;i++)core+=seps[i-1]+parts[i];
  return {core,brand,brandSep:brand?(brandSep.trim()?' '+brandSep.trim()+' ':' · '):''};
}
const toks=s=>(ws(s).toLowerCase().match(/[\p{L}\p{N}]+/gu)??[]);
// Primary keyword: the core topic phrase of the original title/H1, with trailing brand suffixes removed.
const KW_STOP=new Set('a an the of to for in on at by with and or is are be your my our this that how what why can do does i you it from vs'.split(' '));
const kwStem=w=>w.length>4&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w;
const contentToks=s=>toks(s).filter(w=>!KW_STOP.has(w)).map(kwStem);
// Primary keyword phrase: the richer of the core <title> (brand suffix removed, all its segments kept) and the <h1>.
// A shorter, vaguer H1 never replaces a more specific title.
function keywordOf(p){
  const host=hostOf(p.url).split('.')[0];
  const t=stripBrand(ws(p.title),host),h=stripBrand(ws(p.h1),host);
  const tc=strip(t.core),hc=strip(h.core);
  const brandSep=t.brandSep||' · ';
  let kw='';
  if(tc&&hc){
    const T=new Set(contentToks(tc)),H=new Set(contentToks(hc));
    const hExtra=[...H].filter(x=>!T.has(x)).length,tExtra=[...T].filter(x=>!H.has(x)).length;
    if(hExtra>0&&tExtra===0)kw=hc;          // H1 adds keywords the title lacks
    else if(hExtra>0&&tExtra>0)kw=T.size>=H.size?tc:hc; // each has unique words: keep the richer
    else kw=tc;                              // H1 is equal or a vaguer subset of the title
  } else kw=tc||hc||hostOf(p.url)||'This page';
  return {keyword:kw,brand:t.brand||'',brandSep,titleCore:tc,titleTokens:[...new Set(contentToks(tc||hc))]};
}
const DIRISH=/\b(directory|directories|listings?|roundups?|archive|index|launch(?:ed|es)?|startups?|companies|filings)\b/i;
const TOOL_WORDS=[['calculator','Calculator'],['converter','Converter'],['estimator','Estimator'],['generator','Generator'],['checker','Checker'],['finder','Finder'],['lookup','Lookup'],['tracker','Tracker'],['chart','Chart'],['planner','Planner'],['quiz','Quiz']];
function detectKind(p,topic){
  const tl=topic.toLowerCase(),low=(topic+' '+ws(p.title)).toLowerCase();
  const word=TOOL_WORDS.find(([k])=>tl.includes(k))||TOOL_WORDS.find(([k])=>low.includes(k));
  const dirPage=DIRISH.test(low+' '+ws(p.description)+' '+ws(p.h1));
  if(!word&&dirPage&&(p.controls>0||p.tables>0))return {kind:'directory',label:'Directory',word:false};
  if(p.controls>0)return {kind:'tool',label:word?word[1]:'Interactive Tool',word:!!word};
  if(p.tables>0)return {kind:'table',label:word?word[1]:'Comparison Table',word:!!word,ref:!!word};
  if(p.lists>0)return {kind:'checklist',label:'Checklist',word:false};
  return {kind:'none',label:'',word:!!word};
}
const norm=s=>toks(s).join(' ');
// true when the exact keyword phrase (whole words, any case) starts the text
function startsWithKeyword(text,kw){const a=norm(text),b=norm(kw);return !!b&&(a===b||a.startsWith(b+' '));}
function hasKeyword(text,kw){const a=' '+norm(text)+' ',b=norm(kw);return !!b&&a.includes(' '+b+' ');}
const LISTY=/\b(roundups?|directory|directories|list|lists|listings|archive|index|launch(?:ed|es)?|rankings?)\b/i;
const FILLER=new Set(['exact','ultimate','definitive']);
// Word-level signature: lowercase, punctuation and separators removed, "&" read as "and".
// Two titles with the same signature differ only by punctuation and are never offered as different edits.
function wordSignature(x){return ws(String(x==null?'':x).toLowerCase().replace(/&/g,' and ').replace(/[^\p{L}\p{N}\s]+/gu,' ')).replace(/\s+/g,' ').trim();}
// "A X Launched Today and A Y Launched Today USA" -> "A X & Y Launched Today USA" (every unique keyword kept)
function collapseRepeats(core){
  const t=ws(core).split(' ');
  const i=t.findIndex(w=>/^(and|&)$/i.test(w));
  if(i<1||i>=t.length-1)return null;
  const L=t.slice(0,i),R=t.slice(i+1),lo=x=>x.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  let pre=0;while(pre<L.length-1&&pre<R.length-1&&lo(L[pre])===lo(R[pre]))pre++;
  const P=L.slice(0,pre),L2=L.slice(pre),R2=R.slice(pre);
  for(let k=Math.min(L2.length-1,4);k>=1;k--){
    const S=L2.slice(L2.length-k);
    if(S.every(w=>KW_STOP.has(lo(w))))continue;
    for(let idx=1;idx+k<=R2.length;idx++){
      if(S.every((w,j)=>lo(w)===lo(R2[idx+j]))){
        const out=[...P,...L2.slice(0,L2.length-k),'&',...R2.slice(0,idx),...S,...R2.slice(idx+k)].join(' ');
        if(len(out)<=len(core)-8)return out;
      }
    }
  }
  return null;
}
const dropFiller=x=>ws(x.split(' ').filter(w=>!FILLER.has(w.toLowerCase().replace(/[^\p{L}]/gu,''))).join(' ')).replace(/\s+([—–|:·-])\s+(?=[—–|:·-]\s)/gu,' ');
const swapFiller=(x,word)=>x.split(' ').map(w=>FILLER.has(w.toLowerCase().replace(/[^\p{L}]/gu,''))?word:w).join(' ');
const hasFiller=x=>x.split(' ').some(w=>FILLER.has(w.toLowerCase().replace(/[^\p{L}]/gu,'')));
function pageText(p){return (ws(p.title)+' '+ws(p.description)+' '+ws(p.h1)+' '+(p.paragraphs||[]).slice(0,3).join(' ')).toLowerCase();}
function hooks(k,p,kw){
  const text=pageText(p||{});
  const dirish=k.kind==='directory'||(LISTY.test(kw+' '+ws(p&&p.title)+' '+ws(p&&p.h1))&&!(k.kind==='tool'&&k.word));
  if(dirish&&k.kind!=='tool'||k.kind==='directory'){
    const lk=/\blaunch/i.test(kw);
    const out=lk?['Browse Live Launches','Updated Daily','See Every Live Launch',"Browse Today’s List"]:['Browse the Full List & Links','Browse Every Entry','Full List with Links','See Every Entry','Browse the List'];
    const fresh=/\b(daily|today|updated|latest|live|new)\b/.test(text)&&!/\bdaily\b/i.test(kw);
    return out.filter(h=>h!=='Updated Daily'||fresh);
  }
  return {
   tool:['Try It With Your Own Numbers','Instant Result for Your Own Numbers','Plug In Your Own Inputs','Your Result, Instantly','Use Your Own Inputs'],
   table:k.ref?['Look Up Your Exact Number','Find Yours in Seconds','Quick Lookup and Full Table','The Full Table']:['Side-by-Side Comparison','Compare Your Options','See How the Numbers Differ','Compared'],
   checklist:['A Step-by-Step Checklist','What to Do, in Order','Follow the Steps','A Checklist'],
   none:['With Examples and Key Details','Key Details and Examples','Examples, Details and Exceptions','Details and Examples','Key Details']
  }[k.kind]||[];
}
// Title suggestions are word-level rewrites only: every unique core keyword stays (weak filler such as "Exact" may be
// tightened), repeated phrases are collapsed, and separator-only swaps are never offered.
function titleSet(kw,brand,k,p,brandSep){
  p=p||{};
  const MAX=70,orig=ws(p.title),origSig=wordSignature(orig);
  const need=contentToks(kw).filter(w=>!FILLER.has(w));
  const kept=x=>{const T=new Set(toks(x).map(kwStem));return need.every(w=>T.has(w));};
  const text=pageText(p),year=new Date().getUTCFullYear();
  const core=ws(kw);
  const col=collapseRepeats(core);
  const tight=x=>len(x)>58?x.replace(/\s+and\s+/gi,' & '):x;
  const bases=[];const addBase=x=>{x=ws(x);if(x&&!bases.includes(x))bases.push(x);};
  if(col)addBase(col);addBase(tight(core));addBase(core);
  const nf=hasFiller(core)?dropFiller(core):'';
  if(nf)addBase(nf);
  const chosen=[],sigs=new Set([origSig]);
  const push=x=>{x=ws(x);if(!x||len(x)>MAX||!kept(x))return;const sg=wordSignature(x);if(!sg||sigs.has(sg))return;sigs.add(sg);chosen.push(x);};
  // 1) concrete, page-grounded hooks on the tightest base that fits
  for(const h of hooks(k,p,kw))for(const b of bases){const x=b+' — '+h;if(len(x)<=MAX){push(x);break;}}
  // 2) tightened phrase with the brand (shortened when a word like "USA" is already in the title)
  if(brand){
    for(const b of bases){
      const inB=new Set(toks(b));const bw=brand.split(' ').filter(w=>!inB.has(w.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')));
      const bs=bw.length?bw.join(' '):brand;
      for(const cand of [b+(brandSep||' | ')+brand,b+(brandSep||' | ')+bs])if(len(cand)<=MAX&&wordSignature(cand)!==origSig&&(col||cand!==orig)){push(cand);}
      if(chosen.length>=3)break;
    }
  }
  // 3) concrete value words, only when the page itself supports them
  const instant=k.kind==='tool'&&/\binstant/.test(text);
  if(instant)for(const b of bases){if(hasFiller(b)){push(swapFiller(b,'Instant'));}}
  for(const b of (nf?[nf]:bases)){if(!new RegExp('\\b'+year+'\\b').test(orig))push(b+' ('+year+')');}
  if(instant&&nf)push('Instant '+nf);
  if(k.kind==='tool'&&/\bfree\b/.test(text)&&!/\bfree\b/i.test(core))push('Free '+(nf||core));
  if(k.kind==='tool'&&!/\binteractive\b/i.test(core))for(const b of (nf?[nf]:bases))push(b+' (Interactive)');
  // 4) pure tightening (drop weak filler, collapse repeats) when still short of three
  for(const b of bases)push(b);
  return chosen.slice(0,3);
}

const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const endStop=s=>/[.!?]$/u.test(s)?s:s+'.';
function ctas(kw,k){
  return {
   tool:['Enter your own numbers on this page for an instant result.','Use the '+((k.label||'tool').toLowerCase())+' on this page with your own inputs to see the result that fits your situation.','Try different inputs on this page to compare the results side by side.'],
   table:k.ref?['Find your exact figure in the full table on this page.','Look up your own value in the complete table on this page.','See every value in the full table on this page.']:['Compare the options side by side in the table on this page.','See how the options on this page differ, side by side.','Check the side-by-side comparison on this page before you decide.'],
   checklist:['Follow the step-by-step checklist on this page.','Work through each step on this page in order.','Use the checklist on this page to track what is still missing.'],
   directory:['Browse the full list and open every entry on this page.','Search the directory and follow each link to the source.','See every entry, with links, on this page.'],
   none:['See what the quick answer leaves out and who it applies to.','Read the details that change the answer for your situation.','See the specifics and exceptions that a quick answer skips.']
  }[k.kind];
}
// Meta: aim for 135–160 characters, containing the primary keyword naturally.
const STOPW=new Set('a an the of to for in on at by with and or is are be your my our this that how what why can do does i you it from'.split(' '));
const stem=w=>w.length>4&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w;
function coversKeyword(text,kw){const T=new Set(toks(text).map(stem));const K=toks(kw).map(stem).filter(w=>!STOPW.has(w));return K.length>0&&K.every(w=>T.has(w));}

// ---- Meta / H1 / supporting-line copy helpers (no blind title prepending, no mid-phrase cuts) ----
const DANGLE=new Set('a an the of to for in on at by with and or from using as than that which is are be your my our this these those into onto about over under per via vs but if so'.split(' '));
function finish(d){
  d=ws(d);const m0=d.match(/[.!?]+$/);let body=d.replace(/[.!?]+$/,''),cut=false;
  for(let n=0;n<4;n++){
    const m=body.match(/^(.*?)[,;:]?\s+(\S+)$/u);if(!m)break;
    const lw=m[2].toLowerCase().replace(/[^\p{L}]/gu,'');
    if(DANGLE.has(lw)){body=m[1];cut=true;}else break;
  }
  if(!cut)return d;
  return body.replace(/[\s,;:–—-]+$/u,'')+'.';
}
const tightenSentence=x=>{const b=ws(x).replace(/[.!?]+$/,'');const c=collapseRepeats(b);return endStop(c||b);};
const grams4=x=>{const t=toks(x),g=new Set();for(let i=0;i+3<t.length;i++)g.add(t.slice(i,i+4).join(' '));return g;};
const sharesPhrase=(a,b)=>{const A=grams4(a),B=grams4(b);for(const x of A)if(B.has(x))return true;return false;};
const fuzzyHas=(w,T)=>{if(T.has(w))return true;for(const t of T){const n=Math.min(t.length,w.length);if(n>=5&&t.slice(0,Math.min(6,n))===w.slice(0,Math.min(6,n)))return true;}return false;};
function overlapFrac(text,kw){
  const K=contentToks(kw).filter(w=>!FILLER.has(w));if(!K.length)return 0;
  const T=new Set(contentToks(text));return K.filter(w=>fuzzyHas(w,T)).length/K.length;
}
// The existing meta already speaks to the title/H1 keywords: keep its own sentences instead of prepending the title.
function descTopical(p,kw){
  const d=ws(p.description||'');if(len(d)<40)return false;
  return Math.max(overlapFrac(d,kw),p.h1?overlapFrac(d,ws(p.h1)):0)>=0.5;
}
function smartMeta(p,kw,k){
  const LO=135,HI=155;
  const sents=sentences(p.description||'').filter(x=>len(x)>=15).map(tightenSentence);
  const kept=[];for(const x of sents)if(!kept.some(y=>sharesPhrase(x,y)))kept.push(x);
  let out='';
  for(const x of kept){
    const join=t=>out?out+' '+t:t;
    if(len(join(x))<=HI){out=join(x);continue;}
    let t=x.replace(/[.!?]+$/,'');
    while(/,/.test(t)){t=t.replace(/,[^,]*$/,'');if(len(t)>=30&&len(join(t+'.'))<=HI){out=join(t+'.');break;}}
    if(!out)out=x;
  }
  if(!out)return null;
  if(len(out)>HI){return null;}
  if(len(out)<LO){
    const extras=[];
    for(const x of p.paragraphs.slice(0,3).flatMap(sentences)){const t=tightenSentence(x);if(len(t)>=20)extras.push(t);}
    const parts=ws(kw).split(/\s+[—–|:-]\s+/);
    if(parts.length>1){const sub=dropFiller(parts.slice(1).join(' '));if(sub&&len(sub)>=12)extras.push(cap(sub.charAt(0).toLowerCase()===sub.charAt(0)?sub:sub.replace(/\b([A-Z])([a-z]+)/g,(m,a,b,i)=>i===0?m:(/^(US|USA|USDA|SEC|SEO|AI|ZIP)$/.test(a+b)?m:a.toLowerCase()+b)))+'.');}
    const lab=(k.label||'tool').toLowerCase();
    if(k.kind==='tool')extras.push('Pick your inputs for an instant result.','Try your own numbers for an instant result.');
    if(k.kind==='directory')extras.push('Browse the full list on this page.');
    const fits=extras.filter(x=>!sharesPhrase(out,x)&&!norm(out).includes(norm(x))&&len(out+' '+x)>=LO&&len(out+' '+x)<=HI);
    if(fits.length)out=out+' '+fits[0];
  }
  return out;
}
// One grounded supporting line (1 sentence, ~70–130 chars) taken from the page's own copy.
function groundRewrite(x){
  let m=x.match(/^(?:an?|the)\s+((?:free|daily|weekly|live|public|searchable|\s)*)(?:directory|list|database|archive|index)\s+of\s+(.+)$/i);
  if(m){const daily=/daily/i.test(m[1]);let rest=m[2];if(daily)rest=rest.replace(/,\s*updated\s+from\b/i,', updated daily from');return 'Browse '+rest;}
  return x;
}
function supportLine(p,kw,k,avoid){
  const K=new Set(contentToks(kw));
  const raw=[...sentences(p.description||''),...p.paragraphs.slice(0,3).flatMap(sentences)].map(ws).filter(Boolean);
  for(const r0 of raw){
    let x=groundRewrite(tightenSentence(r0));
    if(len(x)>135){let t=x.replace(/[.!?]+$/,'');while(/,/.test(t)&&len(t)>128)t=t.replace(/,[^,]*$/,'');x=endStop(t);}
    x=finish(x);
    if(len(x)<55||len(x)>135)continue;
    const T=contentToks(x);if(!T.length)continue;
    const ov=T.filter(w=>K.has(w)).length/T.length;
    if(ov>=0.6)continue;
    if(avoid&&norm(x)===norm(avoid))continue;
    return x;
  }
  const lab=(k.label||'tool').toLowerCase();
  return {tool:'Use the '+lab+' on this page with your own inputs.',table:'Compare the options on this page side by side before you decide.',checklist:'Follow the steps in order and track what’s still missing.',directory:'Browse the full list on this page and open any entry for its source.',none:cap(ws(kw).replace(/\s+[—–|:-]\s+.*$/,''))+': key details and examples on this page.'}[k.kind];
}
function descSet(p,kw,k){
  if(descTopical(p,kw)){const sm=smartMeta(p,kw,k);if(sm)return finish(sm);}
  return finish(descSetOld(p,kw,k));
}
function descSetOld(p,kw,k){
  const LO=135,HI=160,kwl=kw;
  const pool=[...sentences(p.description||''),...p.paragraphs.flatMap(x=>sentences(x))].map(ws).filter(x=>len(x)>=20);
  const cta=ctas(kw,k);
  const fillers=['The page lays out the details, examples and specifics behind the answer.','It also covers the details and exceptions worth knowing before you decide.','Read on for the specifics, examples and context behind it.','Find the full details on the page.'];
  let best=null;
  const consider=d=>{d=ws(d);if(len(d)>HI)return;const ok=hasKeyword(d,kw)||coversKeyword(d,kw);const own=pool.some(x=>len(x)>=30&&norm(d).includes(norm(x).replace(/\s+/g,' ')));
    const score=(ok?1000:0)+(len(d)>=LO?500:0)+(own?200:0)+Math.min(len(d),HI)/10;if(!best||score>best.score)best={d,score};};
  const bases=[];
  for(const x of pool)if(len(x)<=HI-1)bases.push(endStop(x));
  bases.sort((a,b)=>((hasKeyword(b,kw)?2:coversKeyword(b,kw)?1:0))-((hasKeyword(a,kw)?2:coversKeyword(a,kw)?1:0)));
  if(!bases.length)bases.push(endStop(cap(kwl)));
  if(!bases.some(b=>hasKeyword(b,kw))){
    const content=x=>{const K=toks(kw).map(stem).filter(w=>!STOPW.has(w));const T=new Set(toks(x).map(stem));return K.filter(w=>T.has(w)).length;};
    const descFirst=ws(sentences(p.description||'')[0]||'');
    const cov=(descFirst&&len(descFirst)>=20&&content(descFirst)>=2)?endStop(descFirst):(bases.find(b=>coversKeyword(b,kw))||bases.slice().sort((a,b)=>content(b)-content(a)).find(b=>content(b)>=2));
    if(cov){
      bases.unshift(cap(kw)+': '+cov[0].toLowerCase()+cov.slice(1));
      // long keyword: lead with it and keep as much of the page's own answer as fits in 160
      const lead=cap(kw)+': ';
      if(len(lead+cov)>160&&len(lead)<135){
        const budget=160-len(lead), body=cov.replace(/[.]$/,'');
        let rest='';
        // prefer cutting at a clause boundary (comma/semicolon) so the sentence doesn't end mid-phrase
        const head=body.length>budget-1?body.slice(0,budget):body;const clause=head.replace(/[,;:][^,;:]*$/,'');
        if(clause!==head&&len(clause)>=budget*0.55) rest=clause;
        else rest='';
        rest=rest.replace(/[\s,;:–—-]+$/u,'');
        if(rest)bases.unshift(lead+rest[0].toLowerCase()+rest.slice(1)+'.');
      }
    }
    else bases.unshift(endStop(cap(kw)));
  }
  for(const b of bases){
    consider(b);
    for(const c of cta){
      consider(b+' '+c);
      for(const x of pool)if(!norm(b).includes(norm(x)))consider(b+' '+c+' '+endStop(x));
      for(const f of fillers)consider(b+' '+c+' '+f);
      for(const c2 of cta)if(c2!==c)consider(b+' '+c+' '+c2);
    }
    for(const x of pool)if(!norm(b).includes(norm(x)))consider(b+' '+endStop(x));
    if(best&&best.score>=1500)break;
  }
  return best?best.d:endStop(cap(kwl));
}
function introSet(p,kw,k){
  const sents=sentences(p.paragraphs.slice(0,2).join(' '));
  let lead=sents.find(x=>len(x)>=15)||sents[0]||sentences(p.description||'')[0]||'';
  lead=ws(lead);
  const kept=!!lead;
  lead=lead?endStop(lead):endStop(cap(kw.toLowerCase()))+' The page covers the details behind it.';
  const lab=(k.label||'tool').toLowerCase();
  const inside=p.h2s.filter(h=>len(h)<=60).slice(0,3);
  const listText=inside.length>1?inside.slice(0,-1).join(', ')+' and '+inside[inside.length-1]:inside[0]||'';
  const s2={
   tool:'Use the '+lab+' on this page to see the result for your own numbers — a general answer can’t account for your situation.',
   table:k.ref?'Find your exact figure in the table on this page instead of settling for a rounded average.':'The table on this page puts the options side by side so you can see where they differ and which one fits your situation.',
   checklist:'Work through the steps in order and note anything still missing before you move on.',
   directory:'Browse the full list on this page and open each entry to see the source and details.',
   none:listText?'A quick answer can’t cover everything here: '+listText+'.':'A quick answer can’t show who this applies to or where the details change — that’s what the rest of this page covers.'
  }[k.kind];
  const dup=norm(lead).includes(norm(s2).split(' ').slice(0,5).join(' '));
  return {text:dup?lead:lead+' '+s2,lead,kept,support:supportLine(p,kw,k)};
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

// ---- "Already strong — no change needed" guardrails: never force a cosmetic rewrite of copy that is already good ----
const GENERIC_H1=new Set(['home','welcome','untitled','index','about','about us','page','blog','news','contact','homepage','welcome to our website']);
const isRepetitive=x=>{const t=toks(x).filter(w=>!KW_STOP.has(w)&&w!=='and');const c={};for(const w of t)c[w]=(c[w]||0)+1;return Object.values(c).some(n=>n>=2)||!!collapseRepeats(x);};
const topicOverlap=(text,p,kw)=>Math.max(overlapFrac(text,kw),p.h1?overlapFrac(text,ws(p.h1)):0,p.title?overlapFrac(text,stripBrand(ws(p.title),hostOf(p.url)).core):0);
function titleStrong(p,kw){
  const t=ws(p.title);if(!t)return false;
  if(len(t)>68||len(t)<25)return false;
  if(collapseRepeats(stripBrand(t,hostOf(p.url)).core))return false;
  if(isRepetitive(stripBrand(t,hostOf(p.url)).core))return false;
  const core=stripBrand(t,hostOf(p.url)).core;
  // a strong title names the topic and adds a concrete differentiator (subtitle, descriptor or value word)
  const hasDescriptor=/[—–|:·-]|\b(calculator|converter|directory|roundups?|list|chart|tool|guide|checklist|table|tracker|finder|generator|free|instant|live|daily|weekly|updated)\b/i.test(core)||contentToks(core).length>=4;
  return hasDescriptor;
}
function metaStrong(p,kw){
  const d=ws(p.description||'');const n=len(d);
  if(n<105||n>158)return false;
  if(!/[.!?]$/.test(d))return false;
  if(isRepetitive(d.replace(/\b(and|or)\b/gi,'')))return false;
  const grams=(()=>{const t=toks(d),g=new Set();for(let i=0;i+3<t.length;i++){const x=t.slice(i,i+4).join(' ');if(g.has(x))return true;g.add(x);}return false;})();
  if(grams)return false;
  if(topicOverlap(d,p,kw)<0.4)return false;
  const concrete=/\b(using|with|for|from|by|including|based)\b/i.test(d)||/\d/.test(d)||contentToks(d).length>=8;
  return concrete;
}
function h1Strong(p,kw){
  const h=ws(p.h1);if(!h)return false;
  if(len(h)>60||words(h)<2)return false;
  if(GENERIC_H1.has(h.toLowerCase().replace(/[^\p{L}\s]/gu,'').trim()))return false;
  if(collapseRepeats(h)||isRepetitive(h))return false;
  // must match the page's core topic: share at least half of the keyword's content words, or the keyword shares half of the H1's
  const a=overlapFrac(h,kw),K=new Set(contentToks(kw)),H=contentToks(h);
  const b=H.length?H.filter(w=>K.has(w)).length/H.length:0;
  return Math.max(a,b)>=0.5;
}
function introStrong(p){
  const f=ws(p.paragraphs[0]||'');if(!f)return false;
  if(words(f)>70||words(f)<6)return false;
  if(!/[.!?]$/.test(f))return false;
  if(isRepetitive(f))return false;
  return contentToks(f).length>=4;
}
// A clean, page-grounded opening when the current one is weak: the page's own sentences, no generic filler.
function groundedIntro(p,kw){
  const out=[];
  const pool=[...p.paragraphs.slice(0,3).flatMap(sentences),...sentences(p.description||'')].map(ws).filter(x=>words(x)>=5);
  for(const x of pool){const t=tightenSentence(x);if(!out.some(y=>norm(y)===norm(t)||sharesPhrase(y,t)))out.push(t);if(out.length===2)break;}
  return out.join(' ')||endStop(cap(kw.toLowerCase()));
}
function analyze(input){
  const p=Object.assign({url:'',title:'',description:'',h1:'',h1Count:input&&input.h1?1:0,paragraphs:[],h2s:[],controls:0,tables:0,lists:0,schema:0,invalidSchema:0,words:0,mode:'html'},input||{});
  p.paragraphs=p.paragraphs.map(ws).filter(Boolean);p.h2s=p.h2s.map(ws).filter(Boolean);
  const {keyword:topic0,brand,brandSep}=keywordOf(p);
  const topic=topic0||'This page';
  const k=detectKind(p,topic);
  const titles=titleSet(topic,brand,k,p,brandSep);
  const intro=introSet(p,topic,k);
  const sameT=(x,y)=>ws(x).toLowerCase()===ws(y).toLowerCase();
  const titleKeep=!titles.length&&!!ws(p.title);
  const edit={title:titles.length?titles[0]:(ws(p.title)||topic),titleKeep,alts:titles.slice(1).filter(x=>!ws(p.title)||wordSignature(x)!==wordSignature(p.title)),description:descSet(p,topic,k),h1:collapseRepeats(topic)||topic,support:intro.support,intro:intro.text,jsonld:''};
  if(norm(edit.support)===norm(edit.description))edit.support=supportLine(p,topic,k,edit.description);
  const keep={title:false,meta:false,h1:false,intro:false};
  if(ws(p.title)&&!edit.titleKeep&&titleStrong(p,topic)){edit.titleKeep=true;keep.title=true;edit.title=ws(p.title);edit.alts=[];}
  if(metaStrong(p,topic)){keep.meta=true;edit.description=ws(p.description);}
  if(h1Strong(p,topic)){keep.h1=true;edit.h1=ws(p.h1);}
  if(p.mode!=='copy'||p.paragraphs.length){
    if(introStrong(p)){keep.intro=true;edit.intro=ws(p.paragraphs[0]);}
    else if(p.paragraphs.length){edit.intro=groundedIntro(p,topic);}
  }
  edit.keep=keep;edit.alreadyStrong='Already strong — no change needed';
  if(edit.titleKeep&&!keep.title)keep.title=true;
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
  const kw=topic;
  const h1Ok=startsWithKeyword(edit.h1,kw), metaOk=hasKeyword(edit.description,kw);
  const metaOkAll=metaOk||coversKeyword(edit.description,kw)||(descTopical(p,kw)&&Math.max(overlapFrac(edit.description,kw),p.h1?overlapFrac(edit.description,ws(p.h1)):0)>=0.5);
  const titleTokensAll=(keywordOf(p).titleTokens)||[];
  const titleTokens=titleTokensAll.filter(w=>!FILLER.has(w));
  const allKept=x=>{const T=new Set(toks(x).map(kwStem));return titleTokens.length>0&&titleTokens.every(w=>T.has(w));};
  const missing=x=>{const T=new Set(toks(x).map(kwStem));return titleTokens.filter(w=>!T.has(w));};
  const tightened=x=>{const T=new Set(toks(x).map(kwStem));return titleTokensAll.filter(w=>FILLER.has(w)&&!T.has(w));};
  const titleOk=allKept(edit.title);
  const tnote=(x,ok)=>(ok?'All title keywords kept':'Missing: '+missing(x).join(', '))+(ok&&tightened(x).length?' (tightened “'+tightened(x).join('”, “')+'”)':'')+' · '+len(x)+' chars';
  const seo={
    keyword:kw,
    title:{keywordPreserved:titleOk,length:len(edit.title),note:tnote(edit.title,titleOk)},
    titleAlts:edit.alts.map(x=>({keywordPreserved:allKept(x),length:len(x),note:tnote(x,allKept(x))})),
    meta:{keywordPreserved:metaOkAll,length:len(edit.description),note:(metaOk||coversKeyword(edit.description,kw)?'Keyword preserved':metaOkAll?'Core keywords kept from your original meta':'Keyword missing')+' · '+len(edit.description)+' chars'},
    h1:{keywordPreserved:allKept(edit.h1),note:allKept(edit.h1)?'All title keywords kept':(h1Ok?'Keyword preserved':'Keyword missing')},
    intro:{directAnswerKept:intro.kept,note:intro.kept?'Direct answer kept':'No opening text found'}
  };
  const result={topic,keyword:kw,seo,kind:k.kind,kindLabel:k.label,risk,score,verdict,signals:used.map(s=>({label:s.label,ok:s.ok})),
    before:{title:ws(p.title),description:ws(p.description),h1:ws(p.h1),intro:clip(p.paragraphs.slice(0,2).join(' '),420)},
    edit,recommendations:recommendations(p,topic,k,edit),mode:p.mode,url:p.url};
  result.markdown=toMarkdown(result);
  return result;
}
function toMarkdown(r){
  const L=[];
  const K=Object.assign({title:!!r.edit.titleKeep,meta:false,h1:false,intro:false},r.edit.keep||{});
  const AS='Already strong — no change needed';
  L.push('# Click-optimized copy for '+(r.url||r.topic),'');
  if(r.seo)L.push('Primary keyword locked: "'+r.seo.keyword+'"','');
  if(K.title)L.push('## Title tag',AS+': '+r.before.title,'');else L.push('## Title tag',r.edit.title,'',...(r.seo?['SEO-safe: '+r.seo.title.note]:[]),'',...(r.edit.alts.length?['Alternatives:',...r.edit.alts.map(a=>'- '+a)]:[]),'');
  L.push('## Meta description',...(K.meta?[AS+': '+r.before.description]:[r.edit.description,...(r.seo?['SEO-safe: '+r.seo.meta.note]:[])]),'');
  L.push('## H1 and supporting line',...(K.h1?[AS+': '+r.before.h1]:['# '+r.edit.h1,r.edit.support,...(r.seo?['SEO-safe: '+r.seo.h1.note]:[])]),'');
  L.push('## Opening copy',...(K.intro?[AS+': '+r.before.intro]:[r.edit.intro,...(r.seo?['SEO-safe: '+r.seo.intro.note]:[])]),'');
  L.push('## Recommendations');
  r.recommendations.forEach((x,i)=>{L.push((i+1)+'. **'+x.title+'** — '+x.detail);if(x.copy)L.push('   '+FENCE,'   '+x.copy.split('\n').join('\n   '),'   '+FENCE);});
  return L.join('\n');
}
const api={analyze,keywordOf,detectKind,sentences,words,wordSignature,collapseRepeats};
if(typeof module!=='undefined')module.exports=api;else root.ClickOptimize=api;
})(globalThis);
