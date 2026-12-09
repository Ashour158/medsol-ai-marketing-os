// Close-out Z8: generates the independent-acceptance pack from the registry and the remaining-work classification.
// Usage: pnpm --filter @medsol/contracts build && node scripts/closeout/acceptance-pack.mjs
import {writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {TARGET_ENGINES,TARGET_WORKFLOWS,TARGET_STUDIOS,CLOSEOUT_REMAINING,EXTERNAL_DECISIONS,EXTERNAL_DECISION_STATES} from '../../packages/contracts/dist/index.js';

const out=resolve(process.cwd(),'docs/closeout/acceptance');
mkdirSync(out,{recursive:true});
const rem=new Map(CLOSEOUT_REMAINING.map(r=>[r.id,r]));
const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
/** Each "delivered ..." clause of the blocker history, newest last; these are what a reviewer verifies. */
function delivered(blocker){
 // Tranche labels used across rounds: Build-24 X1, Close-out K8, Round 3a, R5c, R9a, C9c, Part XV R8 / A4.
 const marker=/(?<=^|[.;]\s+)((?:Part X[VI]* )?(?:Build-24 [A-Z0-9]+|Close-out [A-Z0-9-]+(?: [a-z]+)?|Round \d+[a-z]?|[RC]\d+[a-z]?|[A-Z]\d+[a-z]?))(?:\s*\([^)]*\))?:\s*(?:delivered\s+)?/g;
 const text=clean(blocker),hits=[...text.matchAll(marker)];
 return hits.map((m,i)=>{
  const start=m.index+m[0].length,end=i+1<hits.length?hits[i+1].index:text.length;
  const what=text.slice(start,end).split(/\.\s*Remaining:/)[0].replace(/[.\s]+$/,'');
  return{by:m[1],what};
 }).filter(x=>x.what.length>3);
}
const STANDARD=[
 'Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.',
 'Do the main task once with realistic (non-production) data and confirm the result is saved and shown.',
 'Sign in as a user without the permission: the action is refused (not only hidden).',
 'Sign in as a user of another company: the record cannot be seen or changed.',
 'Edit the same record in two windows: the second save is refused with "changed since you opened it".',
 'Where an approval applies, confirm the author cannot approve their own item and a second person can.',
 'Open Settings → Audit and confirm each change above was recorded with who, what and when.',
 'Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).',
];
function section(item){
 const r=rem.get(item.id);
 const lines=[`### ${item.id} — ${item.name}`,'',`**Goal:** ${clean(item.goal)}`,''];
 const d=delivered(item.blocker);
 if(d.length){lines.push('**Delivered — verify each:**');for(const x of d)lines.push(`- [ ] ${x.what} _(${x.by})_`);lines.push('');}
 const limit=clean(item.blocker).split(' Remaining: ').at(-1);
 if(d.some(clause=>clause.by==='Close-out R3H')&&limit){
  lines.push(`**Scope limits:** ${limit}`,'');
 }
 lines.push('**Standard checks:**',...STANDARD.map(s=>'- [ ] '+s),'');
 if(r){
  if(r.internal)lines.push(`**Not built yet (do not test):** ${r.internal}.`);
  if(r.external.length)lines.push('**Needs an owner decision first (out of scope for this acceptance):** '+r.external.map(e=>EXTERNAL_DECISIONS[e]).join('; ')+'.');
  if(r.internal||r.external.length)lines.push('');
 }
 lines.push('**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.','',
  '**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________','');
 return lines.join('\n');
}
const groups=[['ENGINES.md','Engines',TARGET_ENGINES],['WORKFLOWS.md','Workflows',TARGET_WORKFLOWS],['STUDIOS.md','Studios (surfaces)',TARGET_STUDIOS]];
for(const [file,title,items] of groups){
 const partial=items.filter(i=>i.state==='PARTIAL');
 const body=[`# Acceptance checklists — ${title}`,'',`Generated from the registry on ${new Date().toISOString().slice(0,10)} (${partial.length} items). Do not edit by hand; regenerate with \`node scripts/closeout/acceptance-pack.mjs\`.`,
  '','Accept an item only when every box is ticked by someone other than its builder. An item can be marked COMPLETE in the registry only when it is accepted here, nothing is listed under "Not built yet", and every owner decision it needs has been made and verified.','',
  ...partial.map(section)].join('\n');
 writeFileSync(resolve(out,file),body);
}
// Owner decisions: which items each decision unlocks.
const dec=Object.entries(EXTERNAL_DECISIONS).map(([k,v])=>{const ids=CLOSEOUT_REMAINING.filter(r=>r.external.includes(k)).map(r=>r.id);const st=EXTERNAL_DECISION_STATES[k];return`| ${v} | ${st.state==='DEFERRED'?'Deferred ('+st.date+'): stays simulated':st.state} | ${ids.length} | ${ids.join(', ')} |`;});
const internal=CLOSEOUT_REMAINING.filter(r=>r.internal);
writeFileSync(resolve(out,'SUMMARY.md'),[
 '# Acceptance and remaining work — summary','',`Generated ${new Date().toISOString().slice(0,10)} from \`packages/contracts/src/closeout-remaining.ts\`.`,'',
 '| | Items |','|---|---|',
 `| Acceptance only (built; needs independent sign-off) | ${CLOSEOUT_REMAINING.filter(r=>!r.internal&&!r.external.length).length} |`,
 `| Built in-house; also needs owner decisions | ${CLOSEOUT_REMAINING.filter(r=>!r.internal&&r.external.length).length} |`,
 `| In-house work still to build | ${internal.length} |`,`| Total PARTIAL items | ${CLOSEOUT_REMAINING.length} |`,'',
 '## Owner decisions and what each unlocks','','| Decision | Owner status | Items | IDs |','|---|---|---|---|',...dec,'',
 '## In-house work still to build','','| ID | Work |','|---|---|',...internal.map(r=>`| ${r.id} | ${r.internal} |`),''].join('\n'));
console.log('acceptance pack written');
