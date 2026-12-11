/**
 * Publishing guard for generated assets, A2 (the second acceptance proof for slice A).
 *
 * An approval means nothing if the artifact can be swapped after it was approved. The rule is therefore
 * bound to the bytes, not to a time: the job records the digest its approval covers, and publishing is
 * allowed only while the revision it would publish still has exactly that digest.
 *
 * Three refusals, all by reason rather than by exception message, so the caller can show them:
 *
 *   generation_not_approved            the job has not reached APPROVED
 *   generation_asset_changed          the revision's digest is not the digest the approval covers
 *   generation_approval_scope_changed the approval's scope digest is not the job's scope digest
 *   generation_revision_missing       the job has no filed asset revision
 *
 * This is deliberately a pure function over plain data plus a thin database read, so the same rules are
 * testable without a provider and provable against real rows.
 */

export type GenerationPublishReasons =
  | 'generation_not_approved'
  | 'generation_asset_changed'
  | 'generation_approval_scope_changed'
  | 'generation_revision_missing';

export interface PublishableJob {
  readonly id: string;
  readonly state: string;
  /** The digest the approval covers, copied onto the job when the approval was filed. */
  readonly assetDigest: string | null;
  readonly assetRevisionId: string | null;
  readonly approvalId: string | null;
  /** sha256 over generationScopePayload(intent): what the approval binds. */
  readonly scopeDigest: string;
}

export interface PublishableRevision {
  readonly id: string;
  /** sha256 over the exact bytes, the same value the approval covered. */
  readonly renditionDigest: string;
}

export interface PublishableApproval {
  readonly id: string;
  readonly decision: string;
  readonly scopeDigest: string | null;
}

/**
 * Empty array means publishable. Every reason is reported, not just the first, so a screen can say what
 * is wrong rather than that something is.
 */
/**
 * Two digest formats meet here, and comparing them raw would refuse every asset.
 * `CreativeAssetRevision.renditionDigest` is stored as `sha256:<hex>` (a CHECK constraint on that table
 * enforces it); a `GenerationJob.assetDigest` is bare lowercase hex (a CHECK constraint on that table
 * enforces that). Normalise to bare hex before comparing, so the rule is about the bytes and not about
 * which table wrote the string.
 */
export const digestHex = (value: string | null): string | null =>
  value === null ? null : value.replace(/^sha256:/, '').toLowerCase();

export function generationPublishReasons(
  job: PublishableJob,
  revision: PublishableRevision | null,
  approval: PublishableApproval | null,
): GenerationPublishReasons[] {
  const reasons: GenerationPublishReasons[] = [];
  if (job.state !== 'APPROVED' || !job.approvalId || approval?.decision !== 'APPROVED') reasons.push('generation_not_approved');
  if (!job.assetRevisionId || !revision || revision.id !== job.assetRevisionId) reasons.push('generation_revision_missing');
  // The hash, never a timestamp: a changed asset has a different digest, and an unchanged one does not.
  const approvedHex = digestHex(job.assetDigest);
  const currentHex = digestHex(revision?.renditionDigest ?? null);
  if (!approvedHex || !currentHex || currentHex !== approvedHex) reasons.push('generation_asset_changed');
  if (!approval || !approval.scopeDigest || approval.scopeDigest !== job.scopeDigest) reasons.push('generation_approval_scope_changed');
  return reasons;
}

export function isGenerationPublishable(
  job: PublishableJob,
  revision: PublishableRevision | null,
  approval: PublishableApproval | null,
): boolean {
  return generationPublishReasons(job, revision, approval).length === 0;
}
