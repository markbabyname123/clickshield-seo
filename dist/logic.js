(function(root){
'use strict';
const specific={none:{label:'',hook:'Start with the answer, then explain who it applies to and where the details vary.'},calculator:{label:'Calculator',hook:'Use the calculator on this page to compare results with your own inputs.'},table:{label:'Comparison table',hook:'Use the table to compare the options side by side.'},checklist:{label:'Checklist',hook:'Use the checklist to work through the steps and track what is still missing.'},lookup:{label:'Local lookup',hook:'Use the lookup to find information for your location.'}};
const tidy=s=>String(s??'').trim().replace(/\s+/gu,' ').replace(/[?.!]+$/u,'');
const length=s=>[...s].length;
function publicUrl(s){
  const url=new URL(s);
  const h=url.hostname.toLowerCase().replace(/\.$/,'');
  if(url.protocol!=='https:' || url.username || url.password || url.port || !h.includes('.') || /^\d+\.\d+\.\d+\.\d+$/.test(h) || /(?:^|\.)(?:localhost|local|internal|test|invalid|example|home|lan)$/.test(h)) throw Error('Enter a public HTTPS page URL without credentials or a custom port.');
  url.hash='';return url;
}
function draft(topic,answer,feature){
  const t=tidy(topic),a=tidy(answer),f=specific[feature]??specific.none;
  if (!t) throw Error('Enter a title or topic first.');
  const variant1=a?`${t}: ${a}`:f.label?`${t} | ${f.label}`:t;
  const variant2=f.label?`${f.label} for ${t}`:`${t}: A Practical Guide`;
  const variant3=a&&f.label?`${t} | ${f.label} & ${a}`:f.label?`${t}: Try It With Your Own Details`:`${t}: What to Know`;
  const titles=[...new Set([variant1,variant2,variant3,`${t}: Key Details`])].slice(0,3).map(text=>({text,length:length(text)}));
  return {titles,hook:[a?`Here’s the starting point: ${a}.`:'',f.hook].filter(Boolean).join(' ')};
}
function webPage(name,url){
  return JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:tidy(name),url:publicUrl(url).href},null,2).replace(/</g,'\\u003c');
}
function auditSummary(m){
 const checks=[m.title,m.h1,m.controls>0,m.tables>0,m.schema>0,m.description];
 const tips=[];
 if(!m.title||!m.h1) tips.push('Write a descriptive page title and a clear main heading that match what the page delivers.');
 if(!m.controls) tips.push('If readers need to apply the answer to their own situation, test a calculator or filter. Don’t add one just to earn a checkmark.');
 if(!m.tables) tips.push('If readers need to compare multiple options, consider a labeled table with consistent units and sources.');
 if(m.invalidSchema) tips.push('Check the JSON-LD syntax before publishing. This scan checks syntax, not rich-result eligibility.');
 if(!m.description) tips.push('Write a concise description that says what the reader can do on this page.');
 if(!tips.length) tips.push('The basic signals are present. Pick one high-impression query and check whether the title matches its intent.');
 return {signals:checks.filter(Boolean).length,tips};
}
const wordCount=s=>(String(s).match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)??[]).length;
const api={publicUrl,draft,webPage,auditSummary,wordCount};
if(typeof module!=='undefined')module.exports=api;else root.ClickShield=api;
})(globalThis);
