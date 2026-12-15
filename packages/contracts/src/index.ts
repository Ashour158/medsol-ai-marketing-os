import { z } from 'zod';
export const RiskLevelSchema=z.enum(['R0','R1','R2','R3','R4']);
export type RiskLevel=z.infer<typeof RiskLevelSchema>;
export const MarketingRequestSchema=z.object({organizationId:z.string().min(1),requestedOutcome:z.string().min(3),objectiveId:z.string().optional(),productId:z.string().optional(),brandId:z.string().optional(),market:z.string().optional(),audience:z.string().optional(),deadline:z.coerce.date().optional()});
export const CampaignCreatedEventSchema=z.object({eventId:z.string(),organizationId:z.string(),campaignId:z.string(),code:z.string(),occurredAt:z.coerce.date(),correlationId:z.string(),causationId:z.string().optional()});
export type MarketingRequest=z.infer<typeof MarketingRequestSchema>;
export type CampaignCreatedEvent=z.infer<typeof CampaignCreatedEventSchema>;
export * from './events.js'; export * from './approval.js'; export * from './commands.js';
// v2 is a target-state inventory, never an execution authority.
export * from './blueprint-v2.js';
export * from './structure-map.js';
export * from './closeout-remaining.js';
export * from './blueprint-v2-compiler.js';

export * from './blueprint-v2-simulator.js';
export * from './oidc-tenant.js';
export * from './disposable-oidc.js';
export * from './staging-oidc.js';

export * from './offline-campaign-stages.js';

export * from './combined-commercial.js';

export * from './industry-packs.js';
export * from './observance-catalog.js';
export * from './observance-calendar.js';
export * from './access-catalog.js';
export * from './workspace-tabs.js';
export * from './studio-registry.js';
export * from './launch-settings.js';
export * from './generation.js';
export * from './agent-hooks.js';
export * from './currency.js';
export * from './acceptance-records.js';
export * from './token-bucket.js';
export * from './pilot-messages.js';
export * from './live-connectors.js';
export * from './customer-plane.js';
export * from './rule-packs.js';
export * from './rule-packs/index.js';
export * from './generation-providers.js';
export * from './provider-credential-usable.js';
export * from './generation-reservation.js';
export * from './provider-attestation.js';
export * from './annual-plan.js';
export * from './brand-core.js';
