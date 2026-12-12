/**
 * Composition roots that exist and are deliberately not started.
 *
 * The shape mirrors the Part XVII DEFERRED state (packages/contracts/src/blueprint-v2.ts:1676):
 * a reason and a future review date, never a boolean, so a row cannot be added without saying why
 * and when it comes back. Each row is an exemption from the launcher guard in main-entry.test.ts;
 * nothing else may reference a runtime for the guard's purposes, so a row is the only way to keep
 * an unstarted runtime in the tree.
 *
 * Lift each row into the blueprint's deferred registry once blueprint-v2.ts is free of open pull
 * requests (#265 changes it).
 */
export type DeferredRuntime={reason:string;reviewDate:string};
export const DEFERRED_RUNTIMES:Readonly<Record<string,DeferredRuntime>>={
 buildMetaWebhookRuntime:{
  reason:'R2E-B: the isolated Meta callback server. Its four deployment inputs do not exist: a public reverse-proxy route for /hooks/meta, approved per-connection callback bindings, a managed Meta app secret resolver, and a registered Meta app subscription. R2E-B contract 1 names buildMetaWebhookRuntime as the assembly point, so it is kept rather than deleted. The review date is a prompt to look again, not a commitment or a scheduled piece of work.',
  reviewDate:'2027-01-31',
 },
};
