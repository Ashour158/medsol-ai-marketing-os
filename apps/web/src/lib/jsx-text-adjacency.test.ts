import {describe,expect,it} from "vitest";
import {readdirSync,readFileSync,statSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));

function sources(dir:string):string[]{
 return readdirSync(dir).flatMap(name=>{
  const path=join(dir,name);
  if(statSync(path).isDirectory())return name==="node_modules"?[]:sources(path);
  return /\.tsx$/.test(name)&&!/\.test\.tsx$/.test(name)?[path]:[];
 });
}

const GLUE=/tr\((?:[^()]|\([^()]*\))*\)\}\{/;

/**
 * A translated fragment glued straight to the next expression container: {tr("Export")}{pillar}.
 *
 * The split deletes the space the sentence needs, so the button reads "Exportcreative evidence CSV".
 * That is visible damage, not only a screen-reader one, and it cost a Chromium case a hundred-second
 * timeout on a button that was enabled the whole time because the locator asked for the name with
 * the space in it.
 *
 * The rule is the shape and not the intent: a tr() fragment whose closing brace is immediately
 * followed by another container. Two containers with {" "} between them are already separated and are
 * not flagged; an element sibling is not a text join and is not flagged.
 *
 * The fix is to make it one expression or one key, not to insert a space: a sentence assembled from
 * fragments cannot be reordered by a translator, which is the whole reason the catalogue exists.
 */
export function gluedTranslatedFragment(line:string):boolean{
 const trimmed=line.trim();
 if(trimmed.startsWith("//")||trimmed.startsWith("*")||trimmed.startsWith("/*"))return false;
 if(!GLUE.test(line))return false;
 const after=/tr\((?:[^()]|\([^()]*\))*\)\}\{(.{0,12})/.exec(line);
 return !(after&&/^\s*["']\s+["']/.test(after[1]));
}

/**
 * Every site that was glued when this test was written, as `file :: trimmed line`.
 *
 * It may only shrink. Each entry is a sentence that still needs joining into one key, and deleting
 * an entry means the sentence was fixed. A site that is not on this list fails the build, and an
 * entry that no longer appears fails it too, so the list cannot quietly go stale.
 */
const BASELINE:readonly string[]=[
  "app/agent-release-studio.tsx :: <strong>{row.manifest.name}</strong>  {tr(\"· v\")}{row.revision} · {row.status}",
  "app/agent-release-studio.tsx :: <strong>{tr(\"Active tenant release: v\")}{baseline.activeVersion}</strong>",
  "app/blueprint-virtual-studio.tsx :: {tr(\"Virtual agent tasks:\")}{result.preview.virtualAgentTasks} {tr(\"· Human gates:\")}{result.preview.humanDecisionNodes} {tr(\"· Scheduled/event waits:\")}{result.preview.virtualWaitNodes} {tr(\"· Real model, MCP, A2A and provider calls:\")}<strong>0</strong>{tr(\". External effect permission:\")}<strong>{tr(\"DENIED\")}</strong>.",
  "app/campaign-readiness-board.tsx :: {tr(\"Campaign:\")}{row.item.campaignStatus}  {tr(\"· Workflow:\")} {row.item.workflowStatus}",
  "app/campaign-readiness-board.tsx :: {tr(\"Inspected page\")}{page+1}  {tr(\"of\")} {Math.max(1,Math.ceil(count/25))}:",
  "app/campaign-readiness-board.tsx :: {tr(\"UNKNOWN:\")}{row.reason}</span>",
  "app/creative-governance-studio.tsx :: <p style={{fontSize:13}}>{tr(\"Current version:\")} <strong>{tr(\"v\")}{detail.version}</strong>  {tr(\"· Brand:\")} {detail.brandId}</p>",
  "app/creative-governance-studio.tsx :: {assets.map(a=><option key={a.id} value={a.id}>{a.title}  {tr(\"· v\")}{a.version}</option>)}",
  "app/creative-governance-studio.tsx :: {tr(\"Media hash\")}{chosen.renditionDigest}  {tr(\"· Rights expire\")} {new Date(chosen.rightsExpiresAt).toLocaleString()}",
  "app/creative-governance-studio.tsx :: {tr(\"v\")}{r.version} · {r.sourceKind} · {r.rightsReviewedAt?tr(\"Rights reviewed\"):tr(\"Rights pending\")}",
  "app/editorial-calendar-studio.tsx :: <p>{e.assetName??tr(\"Approved creative\")}{e.campaignName&&\" · \"+e.campaignName} · {e.publicationStatus??tr(\"No publication intent\")} · {e.current?tr(\"Current scope\"):tr(\"Stale scope\")}</p>",
  "app/governed-tool-registry-studio.tsx :: <p style={{fontSize:12}}>{tr(\"Declared tools:\")} {row.manifest.toolKeys.join(\", \")} {tr(\"· scopes:\")}{row.manifest.declaredScopes.join(\", \")}</p>",
  "app/governed-tool-registry-studio.tsx :: {tr(\"Manifest:\")}{row.manifestDigest}</p>",
  "app/market-intelligence-studio.tsx :: {tr(\"Evidence triage:\")}{visible.topics.filter(x=>x.freshness===\"STALE\").length} {tr(\"stale topic(s) ·\")}{visible.topics.filter(x=>x.priority===\"RESEARCH_PRIORITY\").length}",
  "app/market-intelligence-studio.tsx :: {visible.processed} {tr(\"reviewed signal records inspected (up to 200) ·\")}{visible.topics.length}  {tr(\"grouped topics · source snapshot\")} {visible.asOf}{tr(\". Independent verification:\")}<strong>{tr(\"not performed\")}</strong>.",
  "app/market-intelligence-studio.tsx :: {x.evidenceCount}  {tr(\"reviewed records ·\")} {x.recentSignals90Days} {tr(\"observed within 90 days ·\")}{x.distinctSourceHosts} {tr(\"distinct HTTPS source hosts ·\")}{x.freshness===\"STALE\"?tr(\"Stale evidence\"):tr(\"Recent observations\")}.",
  "app/offline-dag-graph-editor.tsx :: {tr(\"Cannot open this draft visually:\")}{parsed.error}{tr(\". Advanced JSON remains unchanged.\")}</p>}",
  "app/offline-dag-run-inspector.tsx :: <legend>{tr(\"Acceptance criteria\")}{gate?.contract?.label?\" — \"+gate.contract.label:\"\"}  {tr(\"(tick each one you checked)\")}</legend>",
  "app/offline-revenue-scenario-studio.tsx :: {tr(\"Input baseline:\")}<strong>{ready?qualified:tr(\"No reviewed qualified leads\")}</strong> {tr(\"source-reviewed qualified leads for\")}{summary.campaign.name}{tr(\". Model hypothetical close rates, contract values and margin without contacting a model, CRM, finance system or publishing provider.\")}</p>",
  "app/performance-console.tsx :: <p>{tr(\"Matched CTR:\")} {summary.sourceRecordReconciliation.rates.ctrPercent??\"N/A\"} {tr(\"· click-to-lead:\")}{summary.sourceRecordReconciliation.rates.clickToLeadPercent??\"N/A\"} {tr(\"· qualification:\")}{summary.sourceRecordReconciliation.rates.leadQualificationPercent??\"N/A\"} (%)</p>",
  "app/performance-console.tsx :: <p>{tr(\"Matched groups:\")} {summary.sourceRecordReconciliation.matchedGroups} {tr(\"· Incomplete:\")}{summary.sourceRecordReconciliation.incompleteGroups} {tr(\"· Contradictory:\")}{summary.sourceRecordReconciliation.inconsistentGroups}</p>",
  "app/performance-console.tsx :: <p>{tr(\"Matched impressions:\")} {summary.sourceRecordReconciliation.matchedTotals.impressions} {tr(\"· clicks:\")}{summary.sourceRecordReconciliation.matchedTotals.clicks} {tr(\"· leads:\")}{summary.sourceRecordReconciliation.matchedTotals.leads} {tr(\"· qualified:\")}{summary.sourceRecordReconciliation.matchedTotals.qualifiedLeads}</p>",
  "app/provider-contract-trial-studio.tsx :: <p style={{fontSize:13}}>{tr(\"Actual network requests:\")} {result.actualProviderRequests} {tr(\"· posts:\")}{result.actualPostsPublished}  {tr(\"· emails:\")} {result.actualEmailsSent} {tr(\"· AI calls:\")}{result.actualModelCalls}  {\"· MCP/A2A:\"} {result.actualMcpCalls+result.actualA2aCalls} {tr(\"· verified remote receipts:\")}{result.verifiedRemoteReceipts}</p>",
  "app/provider-contract-trial-studio.tsx :: <p style={{fontSize:13}}>{tr(\"Fixture HTTP exchanges:\")} {result.mockHttpExchanges} {tr(\"· fixture readback matched:\")}{String(result.fixtureReadbackMatches)} {tr(\"· callbacks:\")}{result.mockCallbacks}  {tr(\"(deduplicated:\")} {result.mockDeduplicatedCallbacks})</p>",
  "app/synthetic-conversion-lab.tsx :: <p>{tr(\"Virtual click rate:\")} {snapshot.result.rates.clickThroughPercent??\"N/A\"}{tr(\"% · Virtual form completion:\")}{snapshot.result.rates.formCompletionPercent??\"N/A\"}{tr(\"% · Virtual qualified share:\")}{snapshot.result.rates.qualifiedPercent??\"N/A\"}{tr(\"% · Virtual visit-to-qualified:\")}{snapshot.result.rates.visitToQualifiedPercent??\"N/A\"}%</p>",
  "app/synthetic-email-studio.tsx :: <p><strong>{result.status}</strong>  {tr(\"· Audience:\")} {result.results.syntheticRecipients} {tr(\"· Synthetic eligible:\")}{result.results.syntheticEligible}</p>",
  "app/synthetic-email-studio.tsx :: <p>{tr(\"Withdrawn:\")} {result.results.withdrawn} {tr(\"· Complaint-suppressed:\")}{result.results.complaintSuppressed} {tr(\"· Hard-bounce suppressed:\")}{result.results.hardBounceSuppressed??0} {tr(\"· Missing opt-in:\")}{result.results.missingConsent}</p>",
  "features/admin-access/RulesAdmin.tsx :: <h4>{tr(\"This rule reads\")}</h4><p role=\"status\" className=\"ui-feedback\">{draft||tr(\"Complete the fields above to see the rule as a sentence.\")}</p><h4>{tr(\"Live matching-scenario preview\")}</h4><ol>{preview.map(p=><li key={p.ruleId}>{tr('Step {n}').replace('{n}',String(p.level??1))} · {p.name}: {p.approvals} × {tr(permissionDefinition(p.permission).label)}{p.approver==='LINE_MANAGER'?' '+tr('(line manager)'):''}</li>)}</ol><p className=\"ui-hint\">{tr(\"Steps run in order: step 2 opens when step 1 is complete. A line-manager step goes to the requester's manager; with no manager set, anyone with the permission may approve it. Platform safety checks and independent reviewers cannot be bypassed.\")}</p><div className=\"ui-actions\"><button type=\"submit\" className=\"ui-btn ui-btn-primary\" disabled={busy}>{busy?tr(\"Saving…\"):tr(\"Save rule\")}</button><button type=\"button\" className=\"ui-btn\" disabled={busy} onClick={()=>{setEditing(null);setForm(blankRule);}}>{tr(\"Reset\")}</button></div></form>}</section>;",
  "features/brand/BrandVoice.tsx :: <button type=\"button\" disabled={busy} onClick={()=>void act(()=>apiJson(\"brand-voice/\"+working.id+\"/decide\",{method:\"POST\",body:{decision:\"APPROVED\"}}),\"Approved.\")}>{tr(\"Approve voice v\")}{working.version}</button>",
  "features/campaigns/CampaignPhase.tsx :: <span aria-hidden=\"true\">{g.ok?\"✓\":g.blocking?\"○\":\"!\"}</span> {tr(g.label)}{!g.ok&&<> · <Link href={\"/app/\"+g.tab} aria-label={tr(\"Fix:\")+\" \"+tr(g.label)}>{tr(\"Fix this\")}</Link></>}{!g.ok&&!g.blocking&&<span className=\"ui-muted\"> {tr(\"(recommended)\")}</span>}</li>)}</ul>}",
  "features/company/CompanySetup.tsx :: <p className=\"alpha-subtle\">{state.completeness.percent}{tr(\"% complete\")}{state.completeness.sections.some(s=>!s.complete)?\" · \"+tr(\"Still empty:\")+\" \"+state.completeness.sections.filter(s=>!s.complete).map(s=>tr(s.label)).join(\", \"):\"\"}</p>",
  "features/notifications/NotificationsInbox.tsx :: onChange={x=>setDraft(d=>toggleInApp(d,e.type,x.target.checked,e.mutable,e.defaultChannels))}/> {tr(e.label)}{!e.mutable&&<span className=\"ui-muted\"> {tr(\"(critical, always on)\")}</span>}</label>)}",
  "features/planning/ResultsProposal.tsx :: return <details open><summary>{tr(\"What the results suggest\")}{p?\" · \"+tr(RESULTS_STATUS_LABELS[p.status]):\"\"}</summary>",
  "features/reports/ReportTemplates.tsx :: <ul className=\"alpha-status-list\">{templates.map(t=><li key={t.id}><span>{t.name} · {t.sourceReportId} · {tr(t.status)}{t.reviewNote?\" · \"+t.reviewNote:\"\"}</span>",
  "features/settings/SettingsCenter.tsx :: {defs.map(d=>{const v=values[d.key],disabled=busy||!can(session,d.editPermission),help=d.key+'-help',plain=SECURITY_EXPLANATIONS[d.key];return <div key={d.key}><label>{tr(d.label)}{d.type==='boolean'?<input type=\"checkbox\" aria-describedby={help} checked={v===true} disabled={disabled} onChange={e=>change(d.key,e.target.checked)}/>:d.type==='enum'?<select aria-describedby={help} value={String(v??'')} disabled={disabled} onChange={e=>change(d.key,e.target.value)}>{d.options?.map(o=><option key={o} value={o}>{tr(o)}</option>)}</select>:d.type==='industry[]'?<select aria-describedby={help} multiple value={Array.isArray(v)?v.map(String):[]} disabled={disabled} onChange={e=>change(d.key,Array.from(e.target.selectedOptions,o=>o.value))}>{INDUSTRY_PACKS.map(p=><option key={p.id} value={p.id}>{p.id}</option>)}</select>:<input aria-describedby={help} type={d.type==='integer'?'number':'text'} min={d.min} max={d.max} disabled={disabled} value={Array.isArray(v)?v.join(', '):String(v??'')} onChange={e=>change(d.key,d.type==='integer'?Number(e.target.value):d.type.endsWith('[]')?listInput(e.target.value):e.target.value)}/>}</label>",
  "features/setup/SetupChecklist.tsx :: <p>{tr(s.detail)}{s.status===\"IN_REVIEW\"?\" \"+tr(\"Waiting for a second person to review.\"):\"\"}{s.status===\"UNKNOWN\"?\" \"+tr(\"You cannot see this area.\"):\"\"}</p></div>",
  "features/social/SocialPublishing.tsx :: {i+1}. {tr(step)}{i<current?\" ✓\":\"\"}</li>;})}</ol>",
  "features/studio/WorkflowStudio.tsx :: :<p>{tr(\"No workflow drafts yet.\")}{manage?tr(\" Start one below.\"):\"\"}</p>}",
  "features/studio/WorkflowStudio.tsx :: <button type=\"button\" disabled={(reason[r.id]??\"\").trim().length<5} onClick={()=>void stepAct(r,\"RETRY\")}>{tr(\"Retry “\")}{r.currentStep}”</button>",
  "features/studio/WorkflowStudio.tsx :: onClick={()=>void migrate(r,x.id)}>{tr(\"Move to rev \")}{x.revision}</button>)}</div>}",
];[copy[i-1],copy[i]]=[copy[i]!,copy[i-1]!];return copy;});invalidate();}}>↑</button>{\" \"}<button type=\"button\" disabled={busy} aria-label={\"Remove \"+m.roleLabel} onClick={()=>{setMembers(old=>old.filter(x=>x.agentId!==m.agentId));invalidate();}}>{tr(\"Remove\")}</button></li>)}</ol>",
  "app/offline-team-assembly-studio.tsx :: {preview&&<><p role=\"status\">{tr(\"Unsigned team draft validated ·\")} {preview.members.length}  {tr(\"members · independent review required.\")}</p><p className=\"alpha-subtle\">{tr(\"Observed release versions are a snapshot, not execution pins. The signed Workflow Studio remains the execution authority.\")}</p><p style={{overflowWrap:\"anywhere\"}}>{preview.digest}</p><ul>{preview.members.map(m=><li key={m.agentId}>{m.roleLabel}: {m.capability}  {tr(\"· observed v\")}{m.observedVersion}{m.installed?\"\":\" \"+tr(\"· baseline not installed\")}</li>)}</ul><button type=\"button\" disabled={busy} onClick={()=>onPrepare(JSON.stringify(preview.manifest,null,2))}>{tr(\"Open unsigned team in Workflow Studio\")}</button></>}",
  "app/performance-console.tsx :: <p>{tr(\"Matched CTR:\")} {summary.sourceRecordReconciliation.rates.ctrPercent??\"N/A\"} {tr(\"· click-to-lead:\")}{summary.sourceRecordReconciliation.rates.clickToLeadPercent??\"N/A\"} {tr(\"· qualification:\")}{summary.sourceRecordReconciliation.rates.leadQualificationPercent??\"N/A\"} (%)</p>",
  "app/performance-console.tsx :: <p>{tr(\"Matched groups:\")} {summary.sourceRecordReconciliation.matchedGroups} {tr(\"· Incomplete:\")}{summary.sourceRecordReconciliation.incompleteGroups} {tr(\"· Contradictory:\")}{summary.sourceRecordReconciliation.inconsistentGroups}</p>",
  "app/performance-console.tsx :: <p>{tr(\"Matched impressions:\")} {summary.sourceRecordReconciliation.matchedTotals.impressions} {tr(\"· clicks:\")}{summary.sourceRecordReconciliation.matchedTotals.clicks} {tr(\"· leads:\")}{summary.sourceRecordReconciliation.matchedTotals.leads} {tr(\"· qualified:\")}{summary.sourceRecordReconciliation.matchedTotals.qualifiedLeads}</p>",
  "app/provider-contract-trial-studio.tsx :: <br/>{tr(\"Body fields:\")} {result.wire.bodyKeys.join(\", \")||tr(\"none\")} {tr(\"· Header names only:\")}{result.wire.headerNames.join(\", \")}</p>}",
  "app/provider-contract-trial-studio.tsx :: <div>{tr(\"Body fields:\")} {step.bodyKeys.join(\", \")||tr(\"none\")} {tr(\"· header names:\")}{step.headerNames.join(\", \")}</div>",
  "app/provider-contract-trial-studio.tsx :: <p style={{fontSize:13}}>{tr(\"Actual network requests:\")} {result.actualProviderRequests} {tr(\"· posts:\")}{result.actualPostsPublished}  {tr(\"· emails:\")} {result.actualEmailsSent} {tr(\"· AI calls:\")}{result.actualModelCalls}  {\"· MCP/A2A:\"} {result.actualMcpCalls+result.actualA2aCalls} {tr(\"· verified remote receipts:\")}{result.verifiedRemoteReceipts}</p>",
  "app/provider-contract-trial-studio.tsx :: <p style={{fontSize:13}}>{tr(\"Fixture HTTP exchanges:\")} {result.mockHttpExchanges} {tr(\"· fixture readback matched:\")}{String(result.fixtureReadbackMatches)} {tr(\"· callbacks:\")}{result.mockCallbacks}  {tr(\"(deduplicated:\")} {result.mockDeduplicatedCallbacks})</p>",
  "app/provider-contract-trial-studio.tsx :: {history&&<><p role=\"status\">{history.entries.length}  {tr(\"stored fixture receipts\")}{history.windowCapped?\" \"+tr(\"· latest 100 only\"):\"\"}  {tr(\"· zero real accounts connected.\")}</p><div style={{overflowX:\"auto\"}}><table aria-label={tr(\"Stored provider trial evidence\")}><thead><tr><th>{tr(\"Observed\")}</th><th>{tr(\"Provider\")}</th><th>{tr(\"Scenario\")}</th><th>{tr(\"Fixture outcome\")}</th></tr></thead><tbody>{history.entries.map(row=><tr key={row.trialRef}><td>{row.observedAt}</td><td>{row.provider}</td><td>{row.scenario}</td><td>{row.contractOutcome}</td></tr>)}</tbody></table></div></>}",
  "app/synthetic-conversion-lab.tsx :: <p>{tr(\"Virtual click rate:\")} {snapshot.result.rates.clickThroughPercent??\"N/A\"}{tr(\"% · Virtual form completion:\")}{snapshot.result.rates.formCompletionPercent??\"N/A\"}{tr(\"% · Virtual qualified share:\")}{snapshot.result.rates.qualifiedPercent??\"N/A\"}{tr(\"% · Virtual visit-to-qualified:\")}{snapshot.result.rates.visitToQualifiedPercent??\"N/A\"}%</p>",
  "app/synthetic-conversion-lab.tsx :: {reviewedQualification&&<p role=\"status\" style={{fontSize:12}}>{tr(\"Historical review\")} {reviewedQualification.approvalId} · {reviewedQualification.decision}  {\"· BANT\"} {reviewedQualification.assessment.bantTotal??tr(\"Unknown\")}  {\"· ICP\"} {reviewedQualification.assessment.icpTotal??tr(\"Unknown\")} · {reviewedQualification.assessment.priority??tr(\"Unknown\")} / {reviewedQualification.assessment.fitTier??tr(\"Unknown\")} · {reviewedQualification.assessment.suggestedReview}{tr(\". Independent internal review:\")} {reviewedQualification.independentInternalReviewRecorded?tr(\"recorded\"):tr(\"not recorded\")}{tr(\". Real lead and consent verification: none. No CRM write or retry.\")}</p>}",
  "app/synthetic-email-studio.tsx :: <p><strong>{result.status}</strong>  {tr(\"· Audience:\")} {result.results.syntheticRecipients} {tr(\"· Synthetic eligible:\")}{result.results.syntheticEligible}</p>",
  "app/synthetic-email-studio.tsx :: <p>{tr(\"Withdrawn:\")} {result.results.withdrawn} {tr(\"· Complaint-suppressed:\")}{result.results.complaintSuppressed} {tr(\"· Hard-bounce suppressed:\")}{result.results.hardBounceSuppressed??0} {tr(\"· Missing opt-in:\")}{result.results.missingConsent}</p>",
  "features/admin-access/RulesAdmin.tsx :: <h4>{tr(\"This rule reads\")}</h4><p role=\"status\" className=\"ui-feedback\">{draft||tr(\"Complete the fields above to see the rule as a sentence.\")}</p><h4>{tr(\"Live matching-scenario preview\")}</h4><ol>{preview.map(p=><li key={p.ruleId}>{tr('Step {n}').replace('{n}',String(p.level??1))} · {p.name}: {p.approvals} × {tr(permissionDefinition(p.permission).label)}{p.approver==='LINE_MANAGER'?' '+tr('(line manager)'):''}</li>)}</ol><p className=\"ui-hint\">{tr(\"Steps run in order: step 2 opens when step 1 is complete. A line-manager step goes to the requester's manager; with no manager set, anyone with the permission may approve it. Platform safety checks and independent reviewers cannot be bypassed.\")}</p><div className=\"ui-actions\"><button type=\"submit\" className=\"ui-btn ui-btn-primary\" disabled={busy}>{busy?tr(\"Saving…\"):tr(\"Save rule\")}</button><button type=\"button\" className=\"ui-btn\" disabled={busy} onClick={()=>{setEditing(null);setForm(blankRule);}}>{tr(\"Reset\")}</button></div></form>}</section>;",
  "features/brand/BrandVoice.tsx :: <button type=\"button\" disabled={busy} onClick={()=>void act(()=>apiJson(\"brand-voice/\"+working.id+\"/decide\",{method:\"POST\",body:{decision:\"APPROVED\"}}),\"Approved.\")}>{tr(\"Approve voice v\")}{working.version}</button>",
  "features/campaigns/CampaignPhase.tsx :: <span aria-hidden=\"true\">{g.ok?\"✓\":g.blocking?\"○\":\"!\"}</span> {tr(g.label)}{!g.ok&&<> · <Link href={\"/app/\"+g.tab} aria-label={tr(\"Fix:\")+\" \"+tr(g.label)}>{tr(\"Fix this\")}</Link></>}{!g.ok&&!g.blocking&&<span className=\"ui-muted\"> {tr(\"(recommended)\")}</span>}</li>)}</ul>}",
  "features/company/CompanySetup.tsx :: <p className=\"alpha-subtle\">{state.completeness.percent}{tr(\"% complete\")}{state.completeness.sections.some(s=>!s.complete)?\" · \"+tr(\"Still empty:\")+\" \"+state.completeness.sections.filter(s=>!s.complete).map(s=>tr(s.label)).join(\", \"):\"\"}</p>",
  "features/notifications/NotificationsInbox.tsx :: onChange={x=>setDraft(d=>toggleInApp(d,e.type,x.target.checked,e.mutable,e.defaultChannels))}/> {tr(e.label)}{!e.mutable&&<span className=\"ui-muted\"> {tr(\"(critical, always on)\")}</span>}</label>)}",
  "features/planning/ResultsProposal.tsx :: return <details open><summary>{tr(\"What the results suggest\")}{p?\" · \"+tr(RESULTS_STATUS_LABELS[p.status]):\"\"}</summary>",
  "features/reports/ReportTemplates.tsx :: <ul className=\"alpha-status-list\">{templates.map(t=><li key={t.id}><span>{t.name} · {t.sourceReportId} · {tr(t.status)}{t.reviewNote?\" · \"+t.reviewNote:\"\"}</span>",
  "features/settings/SettingsCenter.tsx :: {defs.map(d=>{const v=values[d.key],disabled=busy||!can(session,d.editPermission),help=d.key+'-help',plain=SECURITY_EXPLANATIONS[d.key];return <div key={d.key}><label>{tr(d.label)}{d.type==='boolean'?<input type=\"checkbox\" aria-describedby={help} checked={v===true} disabled={disabled} onChange={e=>change(d.key,e.target.checked)}/>:d.type==='enum'?<select aria-describedby={help} value={String(v??'')} disabled={disabled} onChange={e=>change(d.key,e.target.value)}>{d.options?.map(o=><option key={o} value={o}>{tr(o)}</option>)}</select>:d.type==='industry[]'?<select aria-describedby={help} multiple value={Array.isArray(v)?v.map(String):[]} disabled={disabled} onChange={e=>change(d.key,Array.from(e.target.selectedOptions,o=>o.value))}>{INDUSTRY_PACKS.map(p=><option key={p.id} value={p.id}>{p.id}</option>)}</select>:<input aria-describedby={help} type={d.type==='integer'?'number':'text'} min={d.min} max={d.max} disabled={disabled} value={Array.isArray(v)?v.join(', '):String(v??'')} onChange={e=>change(d.key,d.type==='integer'?Number(e.target.value):d.type.endsWith('[]')?listInput(e.target.value):e.target.value)}/>}</label>",
  "features/setup/SetupChecklist.tsx :: <p>{tr(s.detail)}{s.status===\"IN_REVIEW\"?\" \"+tr(\"Waiting for a second person to review.\"):\"\"}{s.status===\"UNKNOWN\"?\" \"+tr(\"You cannot see this area.\"):\"\"}</p></div>",
  "features/social/SocialPublishing.tsx :: {i+1}. {tr(step)}{i<current?\" ✓\":\"\"}</li>;})}</ol>",
  "features/studio/BlueprintStudio.tsx :: return <div key={d.id}>v{d.definitionVersion}: {r?\"release \"+r.status.toLowerCase():d.status===\"COMPILED\"?tr(\"compiled, not released\"):tr(\"draft\")}{d.compiledDigest?<code> {d.compiledDigest.slice(7,19)}…</code>:null}</div>;})}</td>",
  "features/studio/WorkflowStudio.tsx :: :<p>{tr(\"No workflow drafts yet.\")}{manage?tr(\" Start one below.\"):\"\"}</p>}",
  "features/studio/WorkflowStudio.tsx :: <button type=\"button\" disabled={(reason[r.id]??\"\").trim().length<5} onClick={()=>void stepAct(r,\"RETRY\")}>{tr(\"Retry “\")}{r.currentStep}”</button>",
  "features/studio/WorkflowStudio.tsx :: onClick={()=>void migrate(r,x.id)}>{tr(\"Move to rev \")}{x.revision}</button>)}</div>}",
];

function gluedSites():string[]{
 const found:string[]=[];
 for(const file of sources(root)){
  const rel=file.slice(root.length);
  for(const line of readFileSync(file,"utf8").split("\n"))if(gluedTranslatedFragment(line))found.push(rel+" :: "+line.trim());
 }
 return found.sort();
}

describe("a translated fragment is not glued to the next container",()=>{
 it("flags the glued shape and leaves separated ones alone",()=>{
  expect(gluedTranslatedFragment(`<button>{tr("Export")}{pillar} {tr("evidence CSV")}</button>`)).toBe(true);
  expect(gluedTranslatedFragment(`<span>{tr("Status:")}{row.status}</span>`)).toBe(true);
  expect(gluedTranslatedFragment(`<span>{tr("Filter operator state")}{" "}{row.reason}</span>`)).toBe(false);
  expect(gluedTranslatedFragment(`<div>{tr("Export")} {pillar}</div>`)).toBe(false);
  expect(gluedTranslatedFragment(`// {tr("a")}{b}`)).toBe(false);
 });
 it("adds no new glued sentence",()=>{
  const known=new Set(BASELINE);
  expect(gluedSites().filter(site=>!known.has(site))).toEqual([]);
 });
 it("keeps the baseline honest: every entry is still a real site",()=>{
  const present=new Set(gluedSites());
  expect(BASELINE.filter(site=>!present.has(site)),"entries that no longer exist: delete them, they were fixed").toEqual([]);
 });
});
