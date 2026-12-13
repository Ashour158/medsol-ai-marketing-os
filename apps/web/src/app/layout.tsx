import {headers} from "next/headers";
import type {ReactNode} from "react";
import {ConfirmDialogProvider} from "../features/shared/ConfirmDialog";
import "./globals.css";
import "./design-system.css";
// Cached HTML cannot carry a fresh script nonce for each request.
export const dynamic="force-dynamic";
export const metadata={title:"Medsol AI Marketing OS",description:"Governed marketing operations and internal Alpha workspace"};
export default async function Layout({children}:{children:ReactNode}){
 const nonce=(await headers()).get("x-nonce")??undefined;
 return <html lang="en">
  <head>
   {/* Zod 4 reads its shared configuration before constructing the contracts.
       Skip its Function() capability probe, which strict CSP correctly rejects. */}
   <script nonce={nonce}>{"globalThis.__zod_globalConfig = { jitless: true };"}</script>
  </head>
  <body><ConfirmDialogProvider>{children}</ConfirmDialogProvider></body>
 </html>;
}
