const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../dist'), items=require('./playbooks.json');
const BASE='https://freeaiseotool.com';
// Google Analytics 4 (DRV Staffing account), property 569516513
const GA4_ID='G-VEPXX43S1N';
const GA4_TAG='<script async src="https://www.googletagmanager.com/gtag/js?id='+GA4_ID+'"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag(\'js\',new Date());gtag(\'config\',\''+GA4_ID+'\');</script>';
const e=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const logo=(rel)=>'<a class="logo" href="'+rel+'" aria-label="Free AI SEO Tool home"><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><path fill="#1a7f4b" d="M14 2 25 6v7c0 6-5 10-11 13C8 23 3 19 3 13V6Z"/><path fill="#fff" d="m13 7 6 9-4 0-2 4z"/></svg><span>Free AI <b>SEO</b> Tool</span></a>';
const head=(rel,title,desc,canon)=>'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+e(title)+'</title><meta name="description" content="'+e(desc)+'"><link rel="canonical" href="'+BASE+canon+'"><link rel="stylesheet" href="'+rel+'style.css">'+GA4_TAG+'</head><body>';
const nav=(rel)=>'<header class="pb-head">'+logo(rel)+'<nav aria-label="Main"><a href="'+rel+'">Optimize a page</a><a href="'+rel+'playbook/">All playbooks</a></nav></header>';
const foot='<footer class="foot" style="position:static"><span>Templates and checklists — no rankings, AI Overview, or traffic data is measured.</span></footer></body></html>';
// hub
const hub=head('../','SEO Playbooks: Give Readers a Reason to Click | Free AI SEO Tool','Ten industry playbooks for building pages that earn the click after an AI search summary: what to build, a title to test, and what to measure.','/playbook/')+nav('../')+
'<main class="guide"><p class="eyebrow">Playbooks</p><h1>What can your page do that a summary can’t?</h1><p class="lede">Ten examples of useful tools and content, each with a title you can adapt and one thing to measure.</p><div class="hub">'+
items.map(([slug,name,desc])=>'<a href="'+slug+'/"><strong>'+e(name)+'</strong><span>'+e(desc)+'</span></a>').join('')+'</div></main>'+foot;
fs.mkdirSync(path.join(root,'playbook'),{recursive:true});
fs.writeFileSync(path.join(root,'playbook','index.html'),hub);
for(const [slug,name,desc,fix,title,measure] of items){
 const folder=path.join(root,'playbook',slug);fs.mkdirSync(folder,{recursive:true});
 fs.writeFileSync(path.join(folder,'index.html'),head('../../',name+' SEO Playbook | Free AI SEO Tool',desc,'/playbook/'+slug+'/')+nav('../../')+
 '<main class="guide"><a class="back" href="../">All playbooks</a><p class="eyebrow">Industry playbook</p><h1>'+e(name)+'</h1><p class="lede">'+e(desc)+'</p>'+
 '<section><h2>Build something worth using</h2><p>'+e(fix)+'</p></section>'+
 '<section><h2>A title worth testing</h2><p>'+e(title)+'</p><p class="sub">Use this title only if the page actually offers the feature it describes.</p></section>'+
 '<section><h2>What to measure</h2><p>'+e(measure)+'</p></section>'+
 '<a class="cta" href="../../">Optimize your own page</a></main>'+foot);
}
// robots + sitemap
const urls=['/','/playbook/',...items.map(([s])=>'/playbook/'+s+'/')];
fs.writeFileSync(path.join(root,'robots.txt'),'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /workbench/\n\nSitemap: '+BASE+'/sitemap.xml\n');
fs.writeFileSync(path.join(root,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'  <url><loc>'+BASE+u+'</loc></url>').join('\n')+'\n</urlset>\n');
console.log('Built hub, '+items.length+' playbooks, robots.txt and sitemap.xml');

// Cache busting: append ?v=<8-char sha256 of file content> to every local .css/.js reference in every HTML page.
const crypto=require('node:crypto');
const hashCache=new Map();
const hashOf=f=>{if(!hashCache.has(f))hashCache.set(f,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0,8));return hashCache.get(f);};
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(path.join(d,x.name)):[path.join(d,x.name)]);}
let stamped=0;
for(const file of walk(root).filter(f=>f.endsWith('.html'))){
  const src=fs.readFileSync(file,'utf8');
  const out=src.replace(/\b(href|src)="([^"#?]+\.(?:css|js))(?:\?[^"#]*)?(#[^"]*)?"/g,(m,attr,ref,frag)=>{
    if(/^(?:[a-z]+:)?\/\//i.test(ref)||/^[a-z][a-z0-9+.-]*:/i.test(ref))return m;
    const target=ref.startsWith('/')?path.join(root,ref):path.resolve(path.dirname(file),ref);
    if(!target.startsWith(root)||!fs.existsSync(target))return m;
    stamped++;
    return attr+'="'+ref+'?v='+hashOf(target)+(frag||'')+'"';
  });
  if(out!==src)fs.writeFileSync(file,out);
}
// HTML must always revalidate so browsers never keep a page pointing at old asset hashes.
fs.writeFileSync(path.join(root,'_headers'),['/','/*.html','/playbook/*','/workbench/*'].map(r=>r+'\n  Cache-Control: public, max-age=0, must-revalidate\n').join('\n'));
console.log('Cache-busted '+stamped+' local CSS/JS references and wrote _headers');
