import {PrismaClient} from '@prisma/client';
import {eraseTenant} from './tenant-erasure.js';
import {S3Client} from '@aws-sdk/client-s3';
import {purgeTenantMedia} from './s3-versioned-media-store.js';
/**
 * Platform-operator command (no HTTP route). Dry run unless --execute:
 *   node dist/tenant-erasure-cli.js --org <id> --request <offboarding request id> --operator "<name>" [--execute] [--export-acknowledged]
 *   node dist/tenant-erasure-cli.js --org <id> --media-only   (re-run the S3 purge after object-lock retention ends)
 * With MARKETING_MEDIA_S3_BUCKET set, an executed erasure also purges the tenant's S3 media versions.
 * Prints the plan, or the erasure certificate to keep in the operator's records.
 */
export function parseErasureArgs(argv:readonly string[]){
 const value=(flag:string)=>{const i=argv.indexOf(flag);return i>=0?argv[i+1]:undefined;};
 const organizationId=value('--org'),requestId=value('--request'),operator=value('--operator');
 if(!organizationId||!requestId||!operator)throw new Error('Usage: --org <id> --request <id> --operator <name> [--execute] [--export-acknowledged]');
 return{organizationId,requestId,operator,execute:argv.includes('--execute'),exportAcknowledged:argv.includes('--export-acknowledged')};
}
async function purge(org:string){
 const bucket=process.env.MARKETING_MEDIA_S3_BUCKET;
 if(!bucket)return null;
 return purgeTenantMedia(new S3Client({region:process.env.MARKETING_MEDIA_S3_REGION??'',maxAttempts:3}),bucket,org);
}
async function main(){
 const argv=process.argv.slice(2);
 if(argv.includes('--media-only')){
  const i=argv.indexOf('--org'),org=i>=0?argv[i+1]:undefined;
  if(!org)throw new Error('Usage: --org <id> --media-only');
  process.stdout.write(JSON.stringify({media:await purge(org)??'MARKETING_MEDIA_S3_BUCKET not set'},null,2)+'\n');
  return;
 }
 const args=parseErasureArgs(argv),db=new PrismaClient();
 try{
  const result=await eraseTenant(db,{...args,storageDir:process.env.MARKETING_DOC_STORAGE_DIR});
  const media=result.dryRun?null:await purge(args.organizationId);
  process.stdout.write(JSON.stringify({...result,...(media?{media}:{})},null,2)+'\n');
 }finally{await db.$disconnect();}
}
if(require.main===module)main().catch(e=>{process.stderr.write('Erasure refused: '+(e as Error).message+'\n');process.exit(1);});
