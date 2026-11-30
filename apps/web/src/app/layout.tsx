import type {ReactNode} from "react";
import "./globals.css";
import "./design-system.css";
export const metadata={title:"Medsol AI Marketing OS",description:"Governed marketing operations and internal Alpha workspace"};
export default function Layout({children}:{children:ReactNode}){return <html lang="en"><body>{children}</body></html>}
