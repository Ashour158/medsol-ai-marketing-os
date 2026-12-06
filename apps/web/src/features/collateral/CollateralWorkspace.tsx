"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import CollateralStudio from "./CollateralStudio";
import RegulatedCollateralCheck from "./RegulatedCollateralCheck";
import CollateralExports from "../rendering/CollateralExports";

export default function CollateralWorkspace({session}:{session:WorkspaceSession}){
 return <><CollateralStudio session={session}/><RegulatedCollateralCheck session={session}/><CollateralExports session={session}/></>;
}
