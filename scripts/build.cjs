const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../dist'), items=require('./playbooks.json');
const e=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cards=items.map(([slug,name,desc])=>`<a href="playbook/${slug}/"><strong>${e(name)}</strong><span>${e(desc)}</span></a>`).join('');
const htmlPath=path.join(root,'index.html');
const home=fs.readFileSync(htmlPath,'utf8').replace(/<!-- CARDS -->(?:[^]*?)<!-- END CARDS -->|<!-- CARDS -->/,`<!-- CARDS -->${cards}<!-- END CARDS -->`);
fs.writeFileSync(htmlPath,home);
for(const [slug,name,desc,fix,title,measure] of items){
 const folder=path.join(root,'playbook',slug);fs.mkdirSync(folder,{recursive:true});
 fs.writeFileSync(path.join(folder,'index.html'),`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(name)} SEO Playbook | ClickShield</title><meta name="description" content="${e(desc)}"><link rel="stylesheet" href="../../style.css"></head><body><header><div class="wrap top"><a class="brand" href="../../">ClickShield</a><nav aria-label="Main"><a href="../../#audit">Audit</a><a href="../../#rewrite">Rewrite</a><a href="../../#playbooks">Playbooks</a></nav></div></header><main class="wrap guide"><a class="back" href="../../#playbooks">All industry playbooks</a><p class="step">INDUSTRY PLAYBOOK</p><h1>${e(name)}</h1><p class="lede">${e(desc)}</p><section class="card"><h2>Build something worth using</h2><p>${e(fix)}</p></section><section class="card"><h2>A title worth testing</h2><p>${e(title)}</p><p class="sub">Use this title only if the page actually offers the feature it describes.</p></section><section class="card"><h2>What to measure</h2><p>${e(measure)}</p><p><a href="../../#rewrite">Draft a title for your page</a></p></section></main><footer><div class="wrap foot"><strong>ClickShield</strong><a href="../../#method">Methodology</a></div></footer></body></html>`);
}
