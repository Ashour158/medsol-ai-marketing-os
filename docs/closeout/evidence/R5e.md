# R5e daily brand access

WF01 and WF22 open an explicit method-and-path allowlist for scoped daily work. Stored campaign, creative, approval and notification sources determine record visibility. Direct requests, mutations and command receipt replays check the assigned brands. Calendar and copy operations use the same scope. Brand drafting remains governed by approved brand templates.

A PostgreSQL fixture verified that a Brand A member can read and approve within Brand A, and cannot read, transition or approve Brand B. A receipt key from a successful Brand A vote did not expose Brand B. Chromium captured the scoped campaign, calendar, copy and inbox surfaces with fixture data.
