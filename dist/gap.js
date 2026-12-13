(function(root){
'use strict';
const angles={
 decide:{label:'Decision table',brief:'Compare three realistic options against the same constraints. Show who should choose each one and when the recommendation changes.',fallback:'Use case | Best option | Why | When to choose something else',check:'Views of the comparison table or clicks to the recommended next step'},
 calculate:{label:'Calculator or worked scenarios',brief:'Take one or two inputs that actually change the answer. Show three worked scenarios with a formula, units, assumptions, and an edge case. Start with the examples if a calculator is too much work.',fallback:'Scenario | Inputs | Result | Assumptions',check:'Calculator starts and completed results'},
 verify:{label:'Original proof or examples',brief:'Publish the evidence behind one specific claim. Include the source, date, sample size or test conditions, and one result that contradicts the usual advice if you have one.',fallback:'Claim | Source or method | What we found | Limitations',check:'Engagement with the evidence section and clicks to its sources'},
 execute:{label:'Checklist or downloadable template',brief:'Give the reader a numbered checklist, a completed example, and a reusable blank copy. Include the most common failure point and what to do instead.',fallback:'Step | What to do | What good looks like | Common mistake',check:'Downloads, copies, or completed checklist interactions'},
 local:{label:'Local or current lookup',brief:'Help readers find the answer for their actual ZIP, state, or date. Cite the official source and last verified date. Explain what to do when data is missing.',fallback:'Location or date | Result | Source | Last checked',check:'Lookup starts and completed lookups'},
};
const intents={decide:'Choose the right option',calculate:'Get a personalized answer',verify:'Verify a claim or compare evidence',execute:'Do the job with a template',local:'Find a local or current answer'};
const tidy=s=>String(s??'').trim().replace(/\s+/gu,' ');
const tokens=s=>new Set(tidy(s).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)??[]);
function gap(data){
 const get=(k,n)=>[...tidy(data[k])].slice(0,n).join('');
 const query=get('query',140),reader=get('reader',140),job=get('job',250),summary=get('summary',1800),page=get('page',1800),proof=get('proof',550);
 if(!query||!job)throw Error('Enter a search query and what the reader still needs to do.');
 if(!Object.hasOwn(intents,data.intent))throw Error('Choose the reader’s goal.');
 const a=angles[data.intent], have=Boolean(data.have&&proof), s=tokens(summary), extras=[...tokens(page)].filter(t=>!s.has(t)).length;
 const hook=summary?'Answer the basic question in one or two sentences, then put the next useful step immediately below.':'Put the direct answer first, then show how the reader can go further.';
 const findings=[summary?'Compare the supplied summary with the page. If the summary already gives the basic answer, don’t make a longer version of it.':'No summary provided. Treat the plan as a hypothesis; check the actual search results before publishing.'];
 if(summary&&page) findings.push(extras===0?'The supplied page excerpt introduces no new distinct words of three or more characters. That’s a cue to check for repetition, not a claim about equivalent meaning.':'The page excerpt adds '+extras+' distinct words not found in the supplied summary. Check whether they add a decision, result, or action—not just detail.');
 else if(!page) findings.push('No current page excerpt provided. Review the live page for the proposed addition before building it again.');
 const promise=have?'Existing asset you can mention if readers can use it: '+proof:'Build first. Don’t mention this feature in the title or intro until it actually works.';
 const titleBase=query.replace(/[?!]+$/u,'');
 const title=have?titleBase+' | '+a.label:titleBase+' | A Practical Guide';
 return {query,reader,job,summary,page,proof,have,a,hook,findings,promise,title,metric:a.check+'; for Google Search, compare clicks, impressions, CTR and approximate position for the same page and query in comparable 28-day windows. Record the publish date. Traffic changes don’t prove the cause.'};
}
if(typeof module!=='undefined')module.exports={gap};else root.ClickGap={gap};
})(globalThis);
