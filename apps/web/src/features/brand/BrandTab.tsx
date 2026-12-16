"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import BrandCore from "./BrandCore";
import BrandVoice from "./BrandVoice";
/** Brand tab: the guided Brand Core summary (E55, WF110) above the existing brand voice builder (WF50). */
export default function BrandTab({session}:{session:WorkspaceSession}){return <><BrandCore/><BrandVoice session={session}/></>;}
