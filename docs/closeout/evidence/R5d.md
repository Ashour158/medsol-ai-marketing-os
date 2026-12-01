# R5d approvals inbox

E25 and WF22 use the same vote eligibility for a reviewer’s pending steps and recorded decisions. The inbox lists step names, level and vote counts, expiry and the campaign rework action. Cursor paging supports type, brand, risk and age filters. Bulk decisions send independent requests through the existing ApprovalService and report each response.

Focused tests cover approval levels, single-manager steps, duplicate delegates and bounded cursor input. Chromium checked selection and independent partial and completed results with fixture responses. The legacy pending-list response remains available for existing callers when they send no filter query. Real-stack acceptance remains pending.
