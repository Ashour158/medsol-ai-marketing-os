import {redirect} from "next/navigation";

/** Part XVI (WF98): the product entry point is the workspace. The legacy offline lab lives at /lab. */
export default function Root(){redirect("/app");}
