#!/usr/bin/env node
// Creates the offline Ed25519 signing key for workflow releases. Run on YOUR computer, never on the server.
//   node scripts/dag-keygen.mjs [folder]
// Writes <folder>/dag-private.pem (keep it secret and backed up offline) and prints the PUBLIC key to share.
import {generateKeyPairSync} from "node:crypto";
import {mkdirSync,writeFileSync,existsSync} from "node:fs";
import {join,resolve} from "node:path";
const dir=resolve(process.argv[2]??".");
const out=join(dir,"dag-private.pem");
if(existsSync(out)){console.error("Refusing to overwrite "+out);process.exit(1);}
mkdirSync(dir,{recursive:true});
for(;;){
 const {publicKey,privateKey}=generateKeyPairSync("ed25519");
 const der=publicKey.export({type:"spki",format:"der"}).toString("base64");
 // Avoid "+" so the key survives pasting into the Hetzner web console.
 if(!/^[A-Za-z0-9/=]+$/.test(der))continue;
 writeFileSync(out,privateKey.export({type:"pkcs8",format:"pem"}),{mode:0o600});
 console.log("Private key saved to: "+out+"\nKeep it secret. Do not send it to anyone, including Claude.\n");
 console.log("PUBLIC key (safe to share):\n"+der);
 break;
}
