import { z } from 'zod';
/** C0 controls (U+0000–U+001F), DEL and bidi embedding/override/isolate controls (U+202A–U+202E, U+2066–U+2069):
 * invisible characters that can hide or reorder text in names, audit trails and exports. */
export const UNSAFE_TEXT_CHARACTERS=/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/;
export const hasUnsafeTextCharacters=(value:string)=>UNSAFE_TEXT_CHARACTERS.test(value);
/** A display-text field: trimmed, bounded and free of control / bidi-override characters. */
export const safeText=(min:number,max:number)=>z.string().trim().min(min).max(max)
 .refine(v=>!hasUnsafeTextCharacters(v),{message:'must not contain control or text-direction characters'});
export const CAMPAIGN_NAME_MAX_LENGTH=160;
export const CreateCampaignCommandSchema = z.object({commandId:z.string().min(1),organizationId:z.string().min(1),correlationId:z.string().min(1),causationId:z.string().optional(),code:z.string().regex(/^[A-Z0-9_-]+$/),name:safeText(2,CAMPAIGN_NAME_MAX_LENGTH),brandId:z.string().min(1).optional(),objectiveId:z.string().min(1),productId:z.string().optional(),riskLevel:z.enum(['R0','R1','R2','R3','R4']).default('R1')});
export type CreateCampaignCommand=z.infer<typeof CreateCampaignCommandSchema>;
export const TransitionCampaignCommandSchema=z.object({commandId:z.string().min(1),organizationId:z.string().min(1),correlationId:z.string().min(1),causationId:z.string().optional(),campaignId:z.string().min(1),to:z.enum(['IDEA','ASSESSMENT','PROPOSED','APPROVAL_PENDING','APPROVED','PLANNING','IN_PRODUCTION','REVIEW','READY','LIVE','OPTIMIZING','COMPLETED','ANALYZED','LEARNED','ARCHIVED']),expectedVersion:z.number().int().positive().optional(),workflowExecutionId:z.string().optional()});
export type TransitionCampaignCommand=z.infer<typeof TransitionCampaignCommandSchema>;
export const ApproveObjectCommandSchema=z.object({commandId:z.string().min(1),organizationId:z.string().min(1),correlationId:z.string().min(1),approvalId:z.string().min(1),approverUserId:z.string().min(1),decision:z.enum(['APPROVED','REJECTED','APPROVED_WITH_CONDITIONS']),rationale:z.string().min(1),
 /** Close-out Z2: the acceptance criteria the reviewer confirms (required when the gate has a signed step contract). */
 acceptanceConfirmed:z.array(z.string().min(3).max(200)).max(10).optional(),
 /** Close-out round 2 (WF80): how a second reviewer resolved the uncertainty another reviewer recorded on this gate. */
 uncertaintyResolution:z.string().min(10).max(1000).optional()});
export type ApproveObjectCommand=z.infer<typeof ApproveObjectCommandSchema>;