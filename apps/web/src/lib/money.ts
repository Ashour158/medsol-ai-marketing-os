"use client";

import {useCallback} from "react";
import {usePilotLanguage} from "./pilot-messages";
import {formatMoney} from "./ui-format";

/**
 * Money formatting bound to the current UI language, so a screen never chooses
 * a locale for itself and never falls back to English formatting on an Arabic
 * page. formatMoney() still takes a language for code that is not a component.
 */
export function useMoney(){
 const language=usePilotLanguage();
 return useCallback((minor:number,currency="EGP",precision?:number)=>formatMoney(minor,currency,language,precision),[language]);
}
