import {type AgentHook} from '@medsol/contracts';
/** Advisory only; no new executing authorities or external actions. */
export const X2_AGENT_HOOKS:readonly AgentHook[]=[
  {
    "id": "x2-event-plan-checklist",
    "blueprintIds": [
      "E39",
      "WF49"
    ],
    "agentId": "MKT-EVENT-001",
    "brainIds": [
      "B04",
      "B05"
    ],
    "trigger": "ON_REQUEST",
    "reviewPermission": "events:view",
    "description": "Proposes event readiness, agenda and checklist improvements from tenant records.",
    "mode": "ADVISORY"
  },
  {
    "id": "x2-vendor-shortlist",
    "blueprintIds": [
      "WF49"
    ],
    "agentId": "MKT-EVENT-001",
    "brainIds": [
      "B10"
    ],
    "trigger": "ON_REQUEST",
    "reviewPermission": "events:view",
    "description": "Compares recorded vendor criteria and budget feasibility before independent review.",
    "mode": "ADVISORY"
  },
  {
    "id": "x2-event-roi-review",
    "blueprintIds": [
      "E39",
      "WF49"
    ],
    "agentId": "MKT-ANA-001",
    "brainIds": [
      "B07"
    ],
    "trigger": "EVENT",
    "reviewPermission": "events:view",
    "description": "Reviews manual event outcomes, consented attendance and follow-up checkpoints.",
    "eventType": "EVENT_COMPLETED",
    "mode": "ADVISORY"
  },
  {
    "id": "x2-material-expiry-watch",
    "blueprintIds": [
      "E45",
      "WF53"
    ],
    "agentId": "MKT-SCI-001",
    "brainIds": [
      "B08"
    ],
    "trigger": "DAILY",
    "reviewPermission": "field:view",
    "description": "Highlights material expiry, withdrawal and holder recall evidence without releasing inventory.",
    "mode": "ADVISORY"
  },
  {
    "id": "x2-engagement-compliance-check",
    "blueprintIds": [
      "E46",
      "WF52"
    ],
    "agentId": "MKT-SCI-001",
    "brainIds": [
      "B08"
    ],
    "trigger": "ON_REQUEST",
    "reviewPermission": "engagements:view",
    "description": "Checks regulated engagement documentation and fair market value evidence for human review.",
    "mode": "ADVISORY"
  },
  {
    "id": "x2-creator-vetting",
    "blueprintIds": [
      "WF43"
    ],
    "agentId": "MKT-SOC-001",
    "brainIds": [
      "B06"
    ],
    "trigger": "ON_REQUEST",
    "reviewPermission": "events:view",
    "description": "Highlights creator safety, disclosure obligations and recorded rights expiry.",
    "mode": "ADVISORY"
  },
  {
    "id": "x2-coop-claim-check",
    "blueprintIds": [
      "WF61"
    ],
    "agentId": "MKT-PM-001",
    "brainIds": [
      "B10"
    ],
    "trigger": "ON_REQUEST",
    "reviewPermission": "field:view",
    "description": "Checks recorded supplier claim eligibility, evidence, duplicate references and approved caps.",
    "mode": "ADVISORY"
  },
  {
    "id": "x2-internal-comms-review",
    "blueprintIds": [
      "WF62"
    ],
    "agentId": "MKT-CONT-001",
    "brainIds": [
      "B05",
      "B09"
    ],
    "trigger": "ON_REQUEST",
    "reviewPermission": "events:view",
    "description": "Reviews classified internal communication drafts for independent human approval.",
    "mode": "ADVISORY"
  }
];

// Close-out Y4: advisory hooks use native operational owners.
export const Y4_AGENT_HOOKS:readonly AgentHook[]=[
  {
    "id": "y4-event-handoff",
    "blueprintIds": [
      "E39",
      "WF49"
    ],
    "agentId": "MKT-EVENT-001",
    "brainIds": [
      "B04",
      "B05"
    ],
    "reviewPermission": "events:view",
    "description": "Review event logistics and consented follow-up task readiness.",
    "trigger": "ON_REQUEST",
    "mode": "ADVISORY"
  },
  {
    "id": "y4-field-handoff",
    "blueprintIds": [
      "E45",
      "WF53"
    ],
    "agentId": "MKT-PM-001",
    "brainIds": [
      "B04",
      "B10"
    ],
    "reviewPermission": "field:view",
    "description": "Review stock, placement and trade evidence and linked work.",
    "trigger": "ON_REQUEST",
    "mode": "ADVISORY"
  },
  {
    "id": "y4-engagement-handoff",
    "blueprintIds": [
      "E46",
      "WF52"
    ],
    "agentId": "MKT-SCI-001",
    "brainIds": [
      "B08"
    ],
    "reviewPermission": "engagements:view",
    "description": "Review independent engagement evidence and draft transparency.",
    "trigger": "ON_REQUEST",
    "mode": "ADVISORY"
  },
  {
    "id": "y4-creator-handoff",
    "blueprintIds": [
      "WF43"
    ],
    "agentId": "MKT-SOC-001",
    "brainIds": [
      "B06"
    ],
    "reviewPermission": "events:view",
    "description": "Review licensed creator rights and disclosure checklist.",
    "trigger": "ON_REQUEST",
    "mode": "ADVISORY"
  },
  {
    "id": "y4-cofund-handoff",
    "blueprintIds": [
      "WF61"
    ],
    "agentId": "MKT-PM-001",
    "brainIds": [
      "B10"
    ],
    "reviewPermission": "field:view",
    "description": "Review approved supplier claim and linked budget evidence.",
    "trigger": "ON_REQUEST",
    "mode": "ADVISORY"
  },
  {
    "id": "y4-comms-handoff",
    "blueprintIds": [
      "WF62"
    ],
    "agentId": "MKT-CONT-001",
    "brainIds": [
      "B05",
      "B09"
    ],
    "reviewPermission": "events:view",
    "description": "Review internal communications readiness and manual feedback.",
    "trigger": "ON_REQUEST",
    "mode": "ADVISORY"
  }
];
