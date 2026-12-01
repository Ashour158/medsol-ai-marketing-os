-- R5b (WF01, WF22, E25): departments, teams and branches; direct reporting lines; time-boxed approval delegation.
ALTER TABLE "User" ADD COLUMN "orgUnitId" TEXT, ADD COLUMN "managerUserId" TEXT;
CREATE TABLE "OrgUnit" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "name" TEXT NOT NULL,
 "kind" TEXT NOT NULL,
 "parentId" TEXT,
 "managerUserId" TEXT,
 "status" TEXT NOT NULL DEFAULT 'ACTIVE',
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "OrgUnit_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "OrgUnit_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "OrgUnit_organizationId_id_key" ON "OrgUnit"("organizationId","id");
CREATE UNIQUE INDEX "OrgUnit_organizationId_name_key" ON "OrgUnit"("organizationId","name");
CREATE INDEX "OrgUnit_organizationId_parentId_idx" ON "OrgUnit"("organizationId","parentId");
ALTER TABLE "OrgUnit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrgUnit" FORCE ROW LEVEL SECURITY;
CREATE POLICY "OrgUnit_tenant_isolation" ON "OrgUnit"
 USING ("organizationId"=current_setting('app.marketing_tenant_id',true))
 WITH CHECK ("organizationId"=current_setting('app.marketing_tenant_id',true));
CREATE TABLE "ApprovalDelegation" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "delegatorUserId" TEXT NOT NULL,
 "delegateUserId" TEXT NOT NULL,
 "startsAt" TIMESTAMP(3) NOT NULL,
 "endsAt" TIMESTAMP(3) NOT NULL,
 "reason" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'ACTIVE',
 "createdBy" TEXT NOT NULL,
 "revokedBy" TEXT,
 "revokedAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "ApprovalDelegation_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "ApprovalDelegation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "ApprovalDelegation_distinct_people" CHECK ("delegatorUserId"<>"delegateUserId"),
 CONSTRAINT "ApprovalDelegation_window" CHECK ("endsAt">"startsAt")
);
CREATE UNIQUE INDEX "ApprovalDelegation_organizationId_id_key" ON "ApprovalDelegation"("organizationId","id");
CREATE INDEX "ApprovalDelegation_organizationId_delegateUserId_status_idx" ON "ApprovalDelegation"("organizationId","delegateUserId","status");
CREATE INDEX "ApprovalDelegation_organizationId_delegatorUserId_status_idx" ON "ApprovalDelegation"("organizationId","delegatorUserId","status");
ALTER TABLE "ApprovalDelegation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ApprovalDelegation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ApprovalDelegation_tenant_isolation" ON "ApprovalDelegation"
 USING ("organizationId"=current_setting('app.marketing_tenant_id',true))
 WITH CHECK ("organizationId"=current_setting('app.marketing_tenant_id',true));
