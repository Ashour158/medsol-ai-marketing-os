import {PrismaClient} from '@prisma/client';
import {eraseTenant} from './tenant-erasure.js';
/**
 * Platform-operator command (no HTTP route). Dry run unless --execute:
 *   node dist/tenant-erasure-cli.js --org <id> --request <offboarding request id> --operator "<name>" [--execute] [--export-acknowledged]
 * Prints the plan, or the erasure certificate to keep in the operator's records.
 */
export function parseErasureArgs(argv:readonly string[]){
 const value=(flag:string)=>{const i=argv.indexOf(flag);return i>=0?argv[i+1]:undefined;};
 const organizationId=value('--org'),requestId=value('--request'),operator=value('--operator');
 if(!organizationId||!requestId||!operator)throw new Error('Usage: --org <id> --request <id> --operator <name> [--execute] [--export-acknowledged]');
 return{organizationId,requestId,operator,execute:argv.includes('--execute'),exportAcknowledged:argv.includes('--export-acknowledged')};
}
async function main(){
 const args=parseErasureArgs(process.argv.slice(2)),db=new PrismaClient();
 try{
  const result=await eraseTenant(db,{...args,storageDir:process.env.MARKETING_DOC_STORAGE_DIR});
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
 }finally{await db.$disconnect();}
}
if(require.main===module)main().catch(e=>{process.stderr.write('Erasure refused: '+(e as Error).message+'\n');process.exit(1);});
