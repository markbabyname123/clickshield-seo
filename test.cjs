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
assert([none.edit.title,...none.edit.alts].every(t=>[...t].length<=63&&t.startsWith('Am I overpaying rent in my ZIP')));
assert.doesNotMatch(none.edit.title+none.edit.description+none.edit.intro,/calculator|try it with/i,'must not claim a tool the page lacks');
assert.match(none.edit.intro,/^Compare your rent with similar units in your neighborhood\./);
assert.match(none.edit.intro,/Look at similar units and Check recent listings|Look at similar units/);
assert(none.recommendations.some(r=>/calculator or worked examples/.test(r.title)));
assert(none.recommendations.some(r=>/JSON-LD/.test(r.title)));
assert(none.recommendations.some(r=>/meta description/i.test(r.title)),'short meta flagged');
assert.match(none.markdown,/## Title tag/);
const tool=analyze({mode:'url',url:'https://example.com/debt',title:'Debt Payoff Calculator',description:'Work out how fast you can pay off your debt with extra payments each month, step by step.',h1:'Debt Payoff Calculator',h1Count:1,paragraphs:['Enter your balance, rate and payment.'],controls:3,tables:1,schema:1,words:600,h2s:['A','B']});
assert.equal(tool.kind,'tool');assert.equal(tool.risk,'Lower');assert(tool.score>none.score);
assert.match(tool.edit.title,/Own Numbers|Your Numbers|Your Situation/);
assert(tool.edit.title.length<=63);
const ref=analyze({mode:'url',url:'https://x.com',title:'Grams to Cups Chart',h1:'Grams to Cups Chart',tables:1,words:900,paragraphs:['Convert grams to cups for 2,441 ingredients.']});
assert.equal(ref.kind,'table');assert.match(ref.edit.title,/Look Up|Find Yours|Full Table/);
const copyOnly=analyze({mode:'copy',title:'Best CRM for small teams',h1:'Best CRM for small teams',paragraphs:['We compared five tools for small teams on price and setup time.'],words:60});
assert.equal(copyOnly.score,null);assert(!copyOnly.recommendations.some(r=>/JSON-LD|meta description/i.test(r.title)));
assert.equal(analyze({}).topic,'This page');
console.log('Click-optimized copy engine checks passed.');

// /api/fetch target validation
(async()=>{
  const src=fs.readFileSync('functions/api/fetch.js','utf8');
  const mod=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
  assert.equal(mod.checkTarget('https://Example.com/a#x').href,'https://example.com/a');
  assert.equal(mod.checkTarget('http://example.com:80/').hostname,'example.com');
  for(const u of ['','ftp://example.com','https://localhost/','https://127.0.0.1/','https://10.0.0.1/','https://[::1]/','https://2130706433/','https://0x7f.1/','https://a:b@example.com/','https://example.com:8080/','https://intranet/','https://foo.internal/','https://foo.local/','https://169.254.169.254/latest/meta-data'])assert.throws(()=>mod.checkTarget(u),u||'(empty)');
  assert.equal(typeof mod.onRequestGet,'function');
  const bad=await mod.onRequestGet({request:new Request('https://clickshield-seo.pages.dev/api/fetch?url=https://127.0.0.1/')});
  assert.equal(bad.status,400);
  const cross=await mod.onRequestGet({request:new Request('https://clickshield-seo.pages.dev/api/fetch?url=https://example.com/',{headers:{origin:'https://evil.test'}})});
  assert.equal(cross.status,403);
  console.log('/api/fetch SSRF and origin checks passed.');
})().catch(e=>{console.error(e);process.exit(1);});
