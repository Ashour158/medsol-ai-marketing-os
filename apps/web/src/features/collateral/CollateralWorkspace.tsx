"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import CollateralStudio from "./CollateralStudio";
import RegulatedCollateralCheck from "./RegulatedCollateralCheck";
import CollateralExports from "../rendering/CollateralExports";
import {SectionTabs} from "../../components/sanctuary/SectionTabs";

export default function CollateralWorkspace({session}:{session:WorkspaceSession}){
 return <SectionTabs tone="teal" ariaLabel="Collateral views" sections={[
  {id:"drafts",label:"Drafts",render:()=><CollateralStudio session={session}/>},
  {id:"check",label:"Regulated check",render:()=><RegulatedCollateralCheck session={session}/>},
  {id:"exports",label:"Exports",render:()=><CollateralExports session={session}/>},
 ]}/>;
}
