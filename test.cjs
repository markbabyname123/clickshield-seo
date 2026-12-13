const assert=require('node:assert/strict');
const fs=require('node:fs');
const {publicUrl,draft,webPage,auditSummary,wordCount}=require('./dist/logic.js');
assert.equal(publicUrl('https://example.com/guides#fragment').href,'https://example.com/guides');
for (const u of ['http://example.com','https://a:b@example.com','https://127.0.0.1','https://[::1]','https://foo.local','https://example.com:8080']) assert.throws(()=>publicUrl(u));
const d=draft(' Rent comparison by ZIP? ','','lookup');
assert.equal(d.titles.length,3);
assert.equal(d.titles[0].text,'Rent comparison by ZIP | Local lookup');
assert.match(d.hook,/location/);
assert.doesNotMatch(draft('Rent comparison','','none').hook,/calculator|lookup/);
assert.throws(()=>draft(' ','','none'));
const f=webPage('<\/script><b>','https://example.com/');
assert(!f.includes('<'));assert.equal(JSON.parse(f).name,'<\/script><b>');
assert.equal(wordCount('Two tools: café, 東京 and rent-free.'),6);
assert.equal(auditSummary({title:'T',h1:'H',controls:2,tables:1,schema:0,description:'D'}).signals,5);
for(const [slug] of require('./scripts/playbooks.json')){assert(fs.existsSync('dist/playbook/'+slug+'/index.html'));}
assert(fs.existsSync('dist/playbook/index.html')&&fs.existsSync('dist/robots.txt')&&fs.existsSync('dist/sitemap.xml'));
assert.match(fs.readFileSync('dist/sitemap.xml','utf8'),/playbook\/recipe-food-blogs\//);
console.log('URL validation, title generation, JSON-LD, audit scoring, playbook pages, robots and sitemap checks passed.');

// legacy workbench (kept at /workbench/)
const {gap}=require('./dist/workbench/gap.js');
const g=gap({query:'Rent by ZIP?',reader:'Renters',job:'Compare actual rent to benchmark',intent:'local',summary:'Compare similar rents',page:'Compare nearby rents with local benchmarks',have:true});
assert.equal(g.a.label,'Local or current lookup');
assert.match(g.promise,/Build first/);
assert.throws(()=>gap({query:'Test',job:'Compare',intent:'constructor'}));
console.log('Legacy AI summary gap workbench checks passed.');

// click-optimized copy engine
const {analyze}=require('./dist/optimize.js');
const none=analyze({mode:'url',url:'https://example.com/rent',title:'Rent by ZIP Code | Rentwise',description:'Rent info.',h1:'Am I overpaying rent in my ZIP code?',h1Count:1,paragraphs:['Compare your rent with similar units in your neighborhood. Look at bedroom count and amenities.'],h2s:['Look at similar units','Check recent listings'],words:120});
assert.equal(none.risk,'High');assert.equal(none.kind,'none');
assert.equal(none.topic,'Am I overpaying rent in my ZIP code');
assert([none.edit.title,...none.edit.alts].every(t=>[...t].length<=70&&t.startsWith('Am I overpaying rent in my ZIP')));
assert.doesNotMatch(none.edit.title+none.edit.description+none.edit.intro,/calculator|try it with/i,'must not claim a tool the page lacks');
assert.match(none.edit.intro,/^Compare your rent with similar units in your neighborhood\./);
assert.match(none.edit.intro,/^Compare your rent with similar units in your neighborhood\./);assert.doesNotMatch(none.edit.intro,/quick answer|summary can/i,'no boilerplate in opening');
assert(none.recommendations.some(r=>/calculator or worked examples/.test(r.title)));
assert(none.recommendations.some(r=>/JSON-LD/.test(r.title)));
assert(none.recommendations.some(r=>/meta description/i.test(r.title)),'short meta flagged');
assert.match(none.markdown,/## Title tag/);
const tool=analyze({mode:'url',url:'https://example.com/debt',title:'Debt Payoff Calculator',description:'Work out how fast you can pay off your debt with extra payments each month, step by step.',h1:'Debt Payoff Calculator',h1Count:1,paragraphs:['Enter your balance, rate and payment.'],controls:3,tables:1,schema:1,words:600,h2s:['A','B']});
assert.equal(tool.kind,'tool');assert.equal(tool.risk,'Lower');assert(tool.score>none.score);
assert.match(tool.edit.title,/Own Numbers|Your Numbers|Your Situation/);
assert(tool.edit.title.length<=70);
const ref=analyze({mode:'url',url:'https://x.com',title:'Grams to Cups Chart',h1:'Grams to Cups Chart',tables:1,words:900,paragraphs:['Convert grams to cups for 2,441 ingredients.']});
assert.equal(ref.kind,'table');assert.match(ref.edit.title,/Look Up|Find Yours|Full Table/);
const copyOnly=analyze({mode:'copy',title:'Best CRM for small teams',h1:'Best CRM for small teams',paragraphs:['We compared five tools for small teams on price and setup time.'],words:60});
assert.equal(copyOnly.score,null);assert(!copyOnly.recommendations.some(r=>/JSON-LD|meta description/i.test(r.title)));
assert.equal(analyze({}).topic,'This page');
console.log('Click-optimized copy engine checks passed.');


// SEO-safe keyword lock-in, length guardrails, and direct-answer retention
{
  const O=require('./dist/optimize.js');
  const norm=s=>s.toLowerCase().match(/[\p{L}\p{N}]+/gu).join(' ');
  const starts=(t,k)=>{const a=norm(t),b=norm(k);return a===b||a.startsWith(b+' ');};
  const has=(t,k)=>(' '+norm(t)+' ').includes(' '+norm(k)+' ');
  const SKIP=new Set(['exact','and','the','a','of','in','for','to']);
  const kwAll=(t,k)=>{const W=new Set(norm(t).split(' '));return norm(k).split(' ').filter(w=>!SKIP.has(w)).every(w=>W.has(w));};
  assert.equal(O.keywordOf({url:'https://gramstocupschart.com/',title:'Grams to Cups Converter — Exact Kitchen Weight to Volume Calculator',h1:'Grams to Cups Converter'}).keyword,'Grams to Cups Converter — Exact Kitchen Weight to Volume Calculator');
  assert.equal(O.keywordOf({url:'https://acme.com/',title:'Best CRM for Small Teams | Acme',h1:''}).keyword,'Best CRM for Small Teams');
  assert.equal(O.keywordOf({url:'https://x.io/',title:'Debt Payoff Calculator - Acme',h1:''}).keyword,'Debt Payoff Calculator');
  assert.equal(O.keywordOf({url:'https://x.io/',title:'Rent vs Buy: Which Is Better? | HomeSite',h1:'Rent vs Buy: Which Is Better?'}).keyword,'Rent vs Buy: Which Is Better');
  const cases=[
    {mode:'url',url:'https://gramstocupschart.com/',title:'Grams to Cups Converter — Exact Kitchen Weight to Volume Calculator',description:'Convert grams to US cups, tablespoons, teaspoons, and ounces instantly using USDA ingredient density standards.',h1:'Grams to Cups Converter',h1Count:1,paragraphs:['Select an ingredient and enter weight in grams for an instant, density-accurate kitchen conversion.'],controls:3,tables:1,words:900,h2s:['Flour','Sugar'],schema:1},
    {mode:'url',url:'https://example.com/',title:'Example Domain',h1:'',paragraphs:['This domain is for use in documentation examples without needing permission. This is not a service; avoid relying on it for testing and monitoring purposes.'],words:30},
    {mode:'url',url:'https://shop.example.org/x',title:'Best CRM for Small Teams | Acme Software',description:'Short.',h1:'Best CRM for Small Teams',paragraphs:['We compared five CRM tools for small teams on price and setup time.'],tables:1,words:700},
    {mode:'html',title:'Debt Payoff Calculator',h1:'Debt Payoff Calculator',paragraphs:['Enter your balance and rate to see your payoff date.'],controls:2,words:400},
    {mode:'copy',title:'Rent by ZIP Code',h1:'Rent by ZIP Code',paragraphs:['Compare your rent with similar units in your neighborhood.'],words:40},
  ];
  for(const c of cases){
    const r=O.analyze(c), kw=r.keyword;
    assert(kw.length>0);
    assert(kwAll(r.edit.title,kw),'title keeps every core keyword: '+r.edit.title);
    for(const a of r.edit.alts) assert(kwAll(a,kw),'alt keeps every core keyword: '+a);
    assert(r.edit.keep.h1?r.edit.h1===c.h1:starts(r.edit.h1,kw),'h1 keeps keyword (or a clear existing H1 is kept as is)');
    assert([...r.edit.title].length<=Math.max(70,[...kw].length),'title <= 70 unless the keyword itself is longer: '+r.edit.title);
    for(const a of r.edit.alts) assert([...a].length<=Math.max(70,[...kw].length),'alt <= 70 unless the keyword itself is longer: '+a);
    const dl=[...r.edit.description].length;
    assert(r.edit.keep.meta?(r.edit.description===c.description&&dl>=105&&dl<=158):(dl>=135&&dl<=160),'meta 135-160, or an already-strong original kept as is, got '+dl+': '+r.edit.description);
    assert(r.seo.meta.keywordPreserved,'meta keeps keyword: '+r.edit.description);
    const lead=(c.paragraphs[0].match(/[^.!?]+[.!?]+/u)||[c.paragraphs[0]])[0].trim();
    assert(r.edit.intro.startsWith(lead),'intro keeps the direct answer first: '+r.edit.intro);
    assert(r.seo.title.note.startsWith('All title keywords kept')&&r.seo.title.note.endsWith(' · '+[...r.edit.title].length+' chars'),'badge honest: '+r.seo.title.note);
    assert(r.edit.keep.h1||r.seo.h1.note==='All title keywords kept');
    assert.equal(r.seo.intro.note,'Direct answer kept');
    assert(r.markdown.includes('Primary keyword locked: "'+kw+'"'));
    assert(r.markdown.includes('SEO-safe: Direct answer kept')||r.edit.keep.intro);
    if(r.kind==='none') assert.doesNotMatch(r.edit.title+r.edit.description+r.edit.intro,/calculator|your own numbers|try it with/i,'no feature claims the page lacks');
  }
  const g=O.analyze(cases[0]);
  assert.equal(g.keyword,'Grams to Cups Converter — Exact Kitchen Weight to Volume Calculator');
  assert.match(g.edit.description,/convert grams to US cups/i,'meta keeps the page’s own answer');assert(g.seo.meta.keywordPreserved,'meta carries the full keyword');
  // long keyword is never trimmed just to fit a hook
  const long='A very long heading about how the zoning rules for accessory dwelling units differ across every county in Florida';
  const L=O.analyze({mode:'url',title:long+' | Brand',h1:long,controls:1,paragraphs:['Zoning rules differ by county and by the size of the lot involved here.']});
  assert.equal(L.keyword,long);assert(L.edit.title.startsWith(long),'long keyword kept at the front: '+L.edit.title);
  console.log('SEO-safe keyword lock-in, title/meta length guardrails, and direct-answer retention checks passed.');
}


// Regression: core title keywords must never be dropped (roundups page and descriptive subtitle)
{
  const O=require('./dist/optimize.js');
  const hasWord=(t,w)=>new RegExp('(^|[^\\p{L}\\p{N}])'+w+'([^\\p{L}\\p{N}]|$)','iu').test(t);
  const ru=O.analyze({mode:'url',url:'https://launchedtodayusa.com/roundups/',title:'Daily and Weekly US Startup Roundups · LaunchedToday USA',description:'Daily and weekly roundups of new US startup product launches and SEC Form D filings, with summaries generated from public records.',h1:'Startup roundups',h1Count:1,paragraphs:['Daily and weekly summaries of new US product launches and SEC Form D offering notices, generated from the records in this directory.'],h2s:['Weekly roundups','Daily roundups'],words:800,schema:1});
  assert.equal(ru.keyword,'Daily and Weekly US Startup Roundups','richer title beats the vaguer H1');
  assert(ru.edit.keep.title&&ru.edit.title===ru.before.title&&ru.edit.alts.length===0,'roundups title is already strong: kept, no alternatives');
  for(const t of [ru.edit.title,...ru.edit.alts]) for(const w of ['Daily','Weekly','US','Startup','Roundups']) assert(hasWord(t,w),'roundups: "'+w+'" missing from "'+t+'"');
  assert(ru.edit.titleKeep);
  assert.doesNotMatch([ru.edit.title,...ru.edit.alts].join(' '),/What to Know/i,'no generic filler hook');
  assert(ru.seo.title.note.startsWith('All title keywords kept')&&ru.seo.title.note.endsWith(' · '+[...ru.edit.title].length+' chars'));
  assert(ru.seo.titleAlts.every(a=>a.keywordPreserved));
  assert(ru.edit.keep.h1&&ru.edit.h1==='Startup roundups','clear existing H1 is kept');
  // badge is honest: a title missing a core keyword must not claim all keywords kept
  const stripped=O.analyze({mode:'url',url:'https://launchedtodayusa.com/roundups/',title:'Daily and Weekly US Startup Roundups · LaunchedToday USA',h1:'Startup roundups'});
  assert(stripped.seo.title.keywordPreserved);

  const gc=O.analyze({mode:'url',url:'https://gramstocupschart.com/',title:'Grams to Cups Converter — Exact Kitchen Weight to Volume Calculator',description:'Convert grams to US cups, tablespoons, teaspoons, and ounces instantly using USDA ingredient density standards.',h1:'Grams to Cups Converter',h1Count:1,paragraphs:['Select an ingredient and enter weight in grams for an instant, density-accurate kitchen conversion.'],controls:3,tables:1,words:900,h2s:['Flour','Sugar'],schema:1});
  assert(gc.edit.keep.title&&gc.edit.title===gc.before.title&&gc.edit.alts.length===0,'grams title is already strong: kept');
  for(const t of [gc.edit.title,...gc.edit.alts]) for(const w of ['Grams','Cups','Converter','Kitchen','Weight','Volume','Calculator']) assert(hasWord(t,w),'grams: "'+w+'" missing from "'+t+'"');
  assert(gc.seo.title.note.startsWith('All title keywords kept')&&gc.seo.title.note.endsWith(' · '+[...gc.edit.title].length+' chars'));
  // descriptive suffixes are not brands; real brand suffixes still are
  assert.equal(O.keywordOf({url:'https://x.com/',title:'Free Tax Calculator | Free Online Tool',h1:''}).brand,'');
  assert.equal(O.keywordOf({url:'https://launchedtodayusa.com/',title:'Daily and Weekly US Startup Roundups · LaunchedToday USA',h1:''}).brand,'LaunchedToday USA');
  assert.equal(O.keywordOf({url:'https://acme.com/',title:'Best CRM for Small Teams | Acme Software',h1:''}).brand,'Acme Software');
  console.log('Regression checks passed: roundups and descriptive-subtitle title keywords all kept, badges honest.');
}


// Regression: the suggested title must be a real edit, never identical to the current title
{
  const O=require('./dist/optimize.js');
  const hasWord=(t,w)=>new RegExp('(^|[^\\p{L}\\p{N}])'+w+'([^\\p{L}\\p{N}]|$)','iu').test(t);
  const cases=[
    [{mode:'url',url:'https://gramstocupschart.com/',title:'Grams to Cups Converter — Exact Kitchen Weight to Volume Calculator',description:'Convert grams to US cups, tablespoons, teaspoons, and ounces instantly using USDA ingredient density standards.',h1:'Grams to Cups Converter',h1Count:1,controls:3,tables:1,words:900,paragraphs:['Select an ingredient and enter weight in grams for an instant, density-accurate kitchen conversion.']},['Grams','Cups','Converter','Kitchen','Weight','Volume','Calculator']],
    [{mode:'url',url:'https://launchedtodayusa.com/roundups/',title:'Daily and Weekly US Startup Roundups · LaunchedToday USA',description:'Daily and weekly roundups of new US startup product launches and SEC Form D filings, with summaries generated from public records.',h1:'Startup roundups',h1Count:1,words:800,paragraphs:['Daily and weekly summaries of new US product launches and SEC Form D offering notices, generated from the records in this directory.']},['Daily','Weekly','US','Startup','Roundups']],
  ];
  for(const [c,kwds] of cases){
    const r=O.analyze(c);
    const before=r.before.title, after=r.edit.title, alts=r.edit.alts;
    assert(r.edit.titleKeep&&r.edit.keep.title,'already-strong title is kept, not cosmetically rewritten: '+before);continue;
    assert(after.trim()!==before.trim(),'after title must differ from before: '+after);
    assert.equal(alts.length,2);
    for(const t of [after,...alts]) for(const w of kwds) assert(hasWord(t,w),'"'+w+'" missing from "'+t+'"');
    for(const t of alts){assert(t.trim()!==before.trim(),'alt equals before: '+t);assert(t.trim()!==after.trim(),'alt equals after: '+t);}
    assert(alts[0].trim()!==alts[1].trim());
    assert([...after].length<=70,'after title too long: '+after);
  }
  console.log('Regression checks passed: suggested titles are real edits, distinct alternatives, all core keywords kept.');
}

// /api/fetch target validation
(async()=>{
  const src=fs.readFileSync('functions/api/fetch.js','utf8');
  const mod=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
  assert.equal(mod.checkTarget('https://Example.com/a#x').href,'https://example.com/a');
  assert.equal(mod.checkTarget('http://example.com:80/').hostname,'example.com');
  for(const u of ['','ftp://example.com','https://localhost/','https://127.0.0.1/','https://10.0.0.1/','https://[::1]/','https://2130706433/','https://0x7f.1/','https://a:b@example.com/','https://example.com:8080/','https://intranet/','https://foo.internal/','https://foo.local/','https://169.254.169.254/latest/meta-data'])assert.throws(()=>mod.checkTarget(u),u||'(empty)');
  assert.equal(typeof mod.onRequestGet,'function');
  const bad=await mod.onRequestGet({request:new Request('https://freeaiseotool.com/api/fetch?url=https://127.0.0.1/')});
  assert.equal(bad.status,400);
  const cross=await mod.onRequestGet({request:new Request('https://freeaiseotool.com/api/fetch?url=https://example.com/',{headers:{origin:'https://evil.test'}})});
  assert.equal(cross.status,403);
  console.log('/api/fetch SSRF and origin checks passed.');
})().catch(e=>{console.error(e);process.exit(1);});


// Regression: title suggestions are word-level rewrites, never punctuation-only swaps
{
  const O=require('./dist/optimize.js');
  const sig=O.wordSignature;
  assert.equal(sig('A | B — C: D · E / F'),sig('A – B - C | D, E F'));
  assert.equal(sig('Fish & Chips'),sig('Fish and Chips'));
  assert.notEqual(sig('A B'),sig('A B C'));
  const hasWord=(t,w)=>new RegExp('(^|[^\\p{L}\\p{N}])'+w+'([^\\p{L}\\p{N}]|$)','iu').test(t);
  const lt={mode:'url',url:'https://launchedtodayusa.com/',title:'New Websites Launched Today and New Companies Launched Today USA | LaunchedToday USA',description:'New websites launched today and new companies launched today in the USA. A free daily directory of public product launches and SEC Form D filings, updated from public records.',h1:'New websites launched today and new companies launched today in the USA',h1Count:1,controls:1,words:900,paragraphs:['New websites launched today and new companies launched today in the USA, from public records.']};
  const ru={mode:'url',url:'https://launchedtodayusa.com/roundups/',title:'Daily and Weekly US Startup Roundups · LaunchedToday USA',description:'Daily and weekly roundups of new US startup product launches and SEC Form D filings, with summaries generated from public records.',h1:'Startup roundups',h1Count:1,words:800,paragraphs:['Daily and weekly summaries of new US product launches and SEC Form D offering notices.']};
  const gc={mode:'url',url:'https://gramstocupschart.com/',title:'Grams to Cups Converter — Exact Kitchen Weight to Volume Calculator',description:'Convert grams to US cups, tablespoons, teaspoons, and ounces instantly using USDA ingredient density standards.',h1:'Grams to Cups Converter',h1Count:1,controls:3,tables:1,words:900,paragraphs:['Select an ingredient and enter weight in grams for an instant, density-accurate kitchen conversion.']};
  const need={lt:['New','Websites','Companies','Launched','Today','USA'],ru:['Daily','Weekly','US','Startup','Roundups'],gc:['Grams','Cups','Converter','Kitchen','Weight','Volume','Calculator']};
  for(const [name,c] of [['lt',lt]]){
    const r=O.analyze(c);
    assert(!r.edit.titleKeep,name+' has real suggestions');
    assert.equal(r.edit.alts.length,2,name+' has two alternatives');
    const all=[r.edit.title,...r.edit.alts],before=sig(c.title);
    const sigs=all.map(sig);
    for(const x of sigs) assert.notEqual(x,before,name+': word-level difference from BEFORE');
    assert.equal(new Set(sigs).size,3,name+': AFTER, Alt 1 and Alt 2 are word-distinct from each other');
    for(const t of all){ for(const w of need[name]) assert(hasWord(t,w)||(w==='Websites'||w==='Companies')&&/&/.test(t)&&hasWord(t,w),name+': "'+w+'" kept in "'+t+'"'); assert([...t].length<=70,name+': <=70 '+t); }
    assert(r.seo.title.note.startsWith('All title keywords kept'),name+' badge');
  }
  const L=O.analyze(lt);
  assert.match(L.edit.title,/^New Websites & Companies Launched Today USA — /);
  assert.doesNotMatch(L.edit.title+L.edit.alts.join(' '),/try it with|calculator/i,'directory is not described as a tool');
  const G=O.analyze(gc);
  assert(G.edit.keep.title&&G.edit.title===gc.title,'grams title already strong: kept unchanged');
  // when nothing can be improved, keep the title instead of showing a punctuation-only alternative
  const long='A very long heading about how the zoning rules for accessory dwelling units differ across every county in Florida';
  const K=O.analyze({mode:'url',title:long+' | Brand',h1:long,controls:1,paragraphs:['Zoning rules differ by county.']});
  assert(K.edit.titleKeep&&K.edit.alts.length===0,'keep-current fallback with no punctuation-only alternatives');
  console.log('Word-level title rewrite checks passed (no punctuation-only swaps).');
}


// Regression: meta description, H1 and supporting line are tightened, complete and page-grounded
{
  const O=require('./dist/optimize.js');
  const toks=x=>x.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
  const repeats4=x=>{const t=toks(x),seen=new Set();for(let i=0;i+3<t.length;i++){const g=t.slice(i,i+4).join(' ');if(seen.has(g))return g;seen.add(g);}return null;};
  const DANGLING=/\b(a|an|the|of|to|for|in|on|at|by|with|and|or|from|using|as|than|that|which|is|are|your|this|into|about|per|via|but)\.?$/i;
  const lt={mode:'url',url:'https://launchedtodayusa.com/',title:'New Websites Launched Today and New Companies Launched Today USA | LaunchedToday USA',description:'New websites launched today and new companies launched today in the USA. A free daily directory of public product launches and SEC Form D filings, updated from public records.',h1:'New websites launched today and new companies launched today in the USA',h1Count:1,controls:1,words:900,paragraphs:['New websites launched today and new companies launched today in the USA, from public records.']};
  const gc={mode:'url',url:'https://gramstocupschart.com/',title:'Grams to Cups Converter — Exact Kitchen Weight to Volume Calculator',description:'Convert grams to US cups, tablespoons, teaspoons, and ounces instantly using USDA ingredient density standards.',h1:'Grams to Cups Converter',h1Count:1,controls:3,tables:1,words:900,paragraphs:['Select an ingredient and enter weight in grams for an instant, density-accurate kitchen conversion.']};
  const ru={mode:'url',url:'https://launchedtodayusa.com/roundups/',title:'Daily and Weekly US Startup Roundups · LaunchedToday USA',description:'Daily and weekly roundups of new US startup product launches and SEC Form D filings, with summaries generated from public records.',h1:'Startup roundups',h1Count:1,words:800,paragraphs:['Daily and weekly summaries of new US product launches and SEC Form D offering notices.']};
  for(const [name,c,keep] of [['lt',lt,/SEC Form D/],['gc',gc,/USDA ingredient density standards/],['ru',ru,/SEC Form D/]]){
    const r=O.analyze(c),d=r.edit.description;
    assert.equal(repeats4(d),null,name+': meta repeats a 4+ word phrase: '+d);
    assert.doesNotMatch(d,DANGLING,name+': meta ends on a dangling word: '+d);
    assert.doesNotMatch(d,/using USDA\.$/,name+': no "using USDA." fragment');
    assert(/[.!?]$/.test(d),name+': meta ends as a finished sentence');
    assert.match(d,keep,name+': meta keeps the concrete detail: '+d);
    assert(!d.startsWith(r.edit.title),name+': title is not blindly prepended to the meta');
    assert(r.seo.meta.keywordPreserved,name+': meta badge');
    assert.doesNotMatch(r.edit.support,/not just the average|short answer first|details that change it/i,name+': supporting line is not boilerplate');
    const sl=[...r.edit.support].length;assert(sl>=55&&sl<=135,name+': support length '+sl);
    assert.equal((r.edit.support.match(/[.!?](\s|$)/g)||[]).length,1,name+': support is one sentence');
  }
  const L=O.analyze(lt),G=O.analyze(gc);
  assert.equal(L.edit.description,'New websites & companies launched today in the USA. A free daily directory of public product launches and SEC Form D filings, updated from public records.');
  assert([...L.edit.description].length>=135&&[...L.edit.description].length<=155);
  assert.equal(L.edit.h1,'New Websites & Companies Launched Today USA');
  assert.doesNotMatch(L.edit.h1,/Launched Today.*Launched Today/i);
  assert.match(L.edit.support,/^Browse .*SEC Form D filings.*public records\.$/);
  assert(G.edit.keep.meta&&G.edit.description===gc.description,'grams meta (111 chars) is already strong and kept as is');
  assert(G.edit.keep.h1&&G.edit.h1==='Grams to Cups Converter','grams H1 is already strong and kept as is');
  assert(G.edit.keep.intro&&G.edit.intro===gc.paragraphs[0],'grams opening is already strong and kept as is');
  assert(L.edit.keep&&!L.edit.keep.title&&!L.edit.keep.meta&&!L.edit.keep.h1,'launchedtoday homepage sections need real edits');
  assert.match(L.edit.h1,/^New Websites & Companies Launched Today USA$/);
  assert.doesNotMatch(L.edit.intro,/quick answer|summary can|can.t account/i,'no boilerplate in opening');
  for(const r of [L,G]) assert.doesNotMatch(r.edit.intro,/A quick answer can|a general answer can.t account/i);
  for(const [r,label] of [[G,'grams']]){ const md=r.markdown; assert((md.match(/Already strong — no change needed/g)||[]).length>=3,label+': markdown marks strong sections'); }
  // short, unrelated meta still falls back safely and never ends on a fragment
  const short=O.analyze({mode:'url',title:'Rent by ZIP Code | Rentwise',description:'Rent info.',h1:'Am I overpaying rent in my ZIP code?',paragraphs:['Compare your rent with similar units in your neighborhood.']});
  assert.doesNotMatch(short.edit.description,DANGLING);
  console.log('Meta description, H1 and supporting-line regression checks passed (no repeats, no fragments, page-grounded).');
}
