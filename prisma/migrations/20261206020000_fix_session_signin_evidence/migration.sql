-- Security fix (WF22 step-up / sign-out everywhere). Existing tenant tables, already FORCE RLS
-- (AuthSession: r3n_session_metric_rls; User: r3q_iam_agent_brain_workflow_rls); no new table.
-- AuthSession.signInAt: when the person actually signed in, recorded at registration only from the
-- token's auth_time, or from its iat when the token was minted moments before (the login that created
-- the session). NULL means no sign-in evidence: step-up-protected changes require re-authentication.
ALTER TABLE "AuthSession" ADD COLUMN "signInAt" TIMESTAMP(3);
-- User.sessionsRevokedAt: set by "sign out everywhere"; a token issued at or before it cannot open a new session.
ALTER TABLE "User" ADD COLUMN "sessionsRevokedAt" TIMESTAMP(3);
