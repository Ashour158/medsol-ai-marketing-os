import type {ReactNode} from "react";
import {ConfirmDialogProvider} from "../features/shared/ConfirmDialog";
import "./globals.css";
import "./design-system.css";
export const metadata={title:"Medsol AI Marketing OS",description:"Governed marketing operations and internal Alpha workspace"};
export default function Layout({children}:{children:ReactNode}){return <html lang="en"><body><ConfirmDialogProvider>{children}</ConfirmDialogProvider></body></html>}
