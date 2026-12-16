#!/usr/bin/env node
// Signs a workflow release digest offline. Run on YOUR computer with your private key.
//   node scripts/dag-sign.mjs <digest> <dag-private.pem>
// <digest> is the "sha256:..." value the Workflow studio shows after you compile a draft.
// Paste the printed signature back into the studio's signed-release form with your key id.
import {sign} from "node:crypto";
import {readFileSync} from "node:fs";
const [digest,keyPath]=process.argv.slice(2);
if(!/^sha256:[0-9a-f]{64}$/.test(digest??"")||!keyPath){
 console.error("Usage: node scripts/dag-sign.mjs sha256:<64 hex> <dag-private.pem>");process.exit(1);
}
const sig=sign(null,Buffer.from("medsol-r3g-dag-signature-v1\n"+digest),readFileSync(keyPath,"utf8"));
console.log(sig.toString("base64url"));
