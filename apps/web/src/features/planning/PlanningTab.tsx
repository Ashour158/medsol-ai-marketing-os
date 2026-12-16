"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import AnnualPlan from "./AnnualPlan";
import PlansAndBudget from "./PlansAndBudget";
/** Budget tab: the yearly plan (E54) above the existing quarterly plans and budget lines. */
export default function PlanningTab({session}:{session:WorkspaceSession}){return <><AnnualPlan session={session}/><PlansAndBudget session={session}/></>;}
