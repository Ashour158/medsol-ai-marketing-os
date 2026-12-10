#!/usr/bin/env node
// R4e/R5 go/no-go: the automated part of docs/release/RELEASE_PLAN.md. Build packages first (pnpm --filter './packages/**' build).
// Exit code 0 only when every automated check passes; people still confirm CI, the restore drill and review findings.
import {goNoGo,LAUNCH_DECISIONS,ACCEPTANCE_RECORDS,PILOT_CRITICAL} from '../../packages/contracts/dist/index.js';
const r=goNoGo();
const line=c=>(c.ok?'PASS ':'OPEN ')+c.id.padEnd(26)+c.detail;
console.log('MedSol go/no-go — '+(r.ready?'READY for the pilot release':'NOT READY'));
for(const c of r.checks)console.log('  '+line(c));
console.log('\nPilot-critical path: '+PILOT_CRITICAL.join(', '));
console.log('Signed acceptance records: '+ACCEPTANCE_RECORDS.length);
console.log('Owner decisions: '+LAUNCH_DECISIONS.map(d=>d.id+'='+d.state).join(', '));
console.log('\nManual checks: CI green on main; restore drill evidence; no open high-severity review findings; simulated features labelled.');
process.exit(r.ready?0:1);
