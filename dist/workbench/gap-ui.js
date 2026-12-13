'use strict';
(function(){
const q=id=>document.getElementById(id);
const fields=['query','reader','job','summary','page','proof','intent'];
const examples={
 rent:{query:'Am I overpaying rent in my ZIP code?',reader:'Renters deciding whether to renew',job:'Compare my actual rent with a ZIP-level benchmark and see the monthly difference.',summary:'Compare your rent with similar units in your neighborhood. Look at bedroom count, amenities, and recent listings.',page:'Compare rent in your neighborhood and consider amenities.',proof:'Published HUD rent benchmark, with the source year and bedroom count shown.',intent:'local',have:false},
 loan:{query:'How much does an extra $100 a month save on credit card debt?',reader:'Cardholders comparing fixed payments',job:'Compare the payoff time and total interest for my own balance and rate.',summary:'Paying $100 extra each month can reduce interest and pay off debt faster. Savings depend on the balance, rate and payments.',page:'Use the calculator to compare payoff time, monthly principal, and total interest.',proof:'A payoff calculator that accepts balance, APR and fixed payment, plus a month-by-month export.',intent:'calculate',have:true},
};
let planText='';
function make(){
 const data=Object.fromEntries(fields.map(k=>[k,q('gap-'+k).value]));
 data.have=q('gap-have').checked;
 let p;
 try{p=ClickGap.gap(data);}catch(e){q('gap-status').textContent=e.message;q('gap-results').hidden=true;return;}
 q('gap-status').textContent='';q('gap-results').hidden=false;
 const values={'gap-label':p.a.label,'gap-task':p.job,'gap-build':p.a.brief,'gap-outline':p.a.fallback,'gap-top':p.hook,'gap-promise':p.promise,'gap-metric':p.metric,'gap-title':p.title};
 Object.entries(values).forEach(([k,v])=>q(k).textContent=v);
 q('gap-findings').replaceChildren(...p.findings.map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));
 planText=['FREE AI SEO TOOL CONTENT BRIEF','Query: '+p.query,p.reader?'Audience: '+p.reader:'','Reader still needs: '+p.job,'What to check: '+p.findings.join(' '),'What to add: '+p.a.label+'. '+p.a.brief,'Starter structure: '+p.a.fallback,'What to put first: '+p.hook,'Title draft: '+p.title,p.promise,p.proof?'Evidence or asset to verify: '+p.proof:'','What to measure: '+p.metric].filter(Boolean).join(String.fromCharCode(10));
 q('gap-notes').value=planText;
}
q('gap-form').addEventListener('submit',e=>{e.preventDefault();make();});
document.querySelectorAll('[data-gap-demo]').forEach(btn=>btn.addEventListener('click',()=>{
 const demo=examples[btn.dataset.gapDemo];fields.forEach(k=>q('gap-'+k).value=demo[k]);q('gap-have').checked=demo.have;make();
}));
q('gap-copy').addEventListener('click',async()=>{
 if(!planText)return;
 try{await navigator.clipboard.writeText(planText);q('gap-copy-status').textContent='Brief copied.';}
 catch{q('gap-notes-box').open=true;q('gap-notes').focus();q('gap-notes').select();q('gap-copy-status').textContent='Select and copy the brief.';}
});
q('gap-to-title').addEventListener('click',()=>{
 q('topic').value=q('gap-query').value.trim().slice(0,140);
 const options={decide:'table',calculate:'calculator',verify:'none',execute:'checklist',local:'lookup'};
 q('feature').value=q('gap-have').checked&&q('gap-proof').value.trim()?options[q('gap-intent').value]:'none';
 q('answer').value='';q('rewrite-form').requestSubmit();q('topic').focus();
});
})();
