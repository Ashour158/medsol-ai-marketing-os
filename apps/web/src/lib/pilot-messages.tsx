"use client";

import {pilotMessage,type PilotLanguage} from "@medsol/contracts";
import {createContext,useCallback,useContext,type ReactNode} from "react";

const PilotLocale=createContext<PilotLanguage>("en");

export function PilotMessageProvider({language,children}:{language:PilotLanguage;children:ReactNode}){
 return <PilotLocale.Provider value={language}>{children}</PilotLocale.Provider>;
}

export function usePilotLanguage(){return useContext(PilotLocale);}

export function usePilotMessages(){
 const language=usePilotLanguage();
 return useCallback((english:string)=>pilotMessage(language,english),[language]);
}
