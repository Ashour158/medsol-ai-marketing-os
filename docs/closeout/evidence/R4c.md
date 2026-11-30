# R4c replica operations evidence

The E50 and WF90 changes share one tenant-fenced PostgreSQL rate bucket across API replicas. The BFF bounds each trusted ingress address locally. Metrics identify their replica, and readiness includes the age of each required worker heartbeat. Repeated scheduler failures stop a dedicated worker so it can restart.

The gate reads exact, time-limited dependency audit exceptions. The allowlist starts empty. CI runs the restore drill after its R3-Y seed and stores the drill output.

A local disposable PostgreSQL 16 instance restored a backup with identical table counts. The restore found 152 tenant tables with FORCE RLS and policies. The restored restricted application role saw its tenant fixture and could not see the other tenant. The PostgreSQL limiter test opened two connection pools and verified that simultaneous requests could not overdraw either bucket.

The compiled API returned HTTP 200 when no workers were required and HTTP 503 with a missing Brain worker heartbeat when that worker was required.

The hosted K5 identity fixture requires the GitHub Actions environment. Local storage and database checks used the pinned Prisma JavaScript adapter because the engine download returned HTTP 403. The observability export and code scanning choices remain with the owner.
