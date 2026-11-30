"use client";
import {Feedback as WorkspaceFeedback} from "../shared/WorkspaceFields";
export {Area,Field,Select,Submit} from "../shared/WorkspaceFields";

export function Feedback({refresh,...props}:{loading:boolean;error:string;notice:string;refresh:()=>Promise<void>}){
 return <WorkspaceFeedback {...props} retry={refresh}/>;
}
