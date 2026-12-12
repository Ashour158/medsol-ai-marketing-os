/** The honest states a data surface can be in, decided once so a component cannot paint two of them at the same time. */
import {ApiError,friendlyApiMessage,isAccessDenied} from "../../lib/access-denied";

/** Exactly one of these reaches the user; never a combination. */
export type FeedbackView=
 |{kind:"loading"}
 |{kind:"refused"}
 |{kind:"error";message:string}
 |{kind:"notice";message:string}
 |{kind:"empty";message:string};

export interface FeedbackInput{
 loading:boolean;
 error:string;
 notice:string;
 emptyText:string;
}

/** One surface, in this order: an error outranks a skeleton (a slow failure must not paint a skeleton over the
 * alert), a skeleton outranks a notice, and with nothing to report the caller's honest sentence is shown instead
 * of an empty live region. */
export function feedbackView({loading,error,notice,emptyText}:FeedbackInput):FeedbackView{
 if(error)return isAccessDenied(error)?{kind:"refused"}:{kind:"error",message:error};
 if(loading)return {kind:"loading"};
 if(notice)return {kind:"notice",message:notice};
 return {kind:"empty",message:emptyText};
}

/** The only text a failed load may put in front of the user: an ApiError's own message, with a permission refusal
 * mapped to the standard access sentence. Anything that is not an ApiError (a TypeError, a bare string) is replaced
 * by the caller's sentence and never printed verbatim. */
export function userFacingError(error:unknown,fallback:string):string{
 if(!(error instanceof ApiError))return fallback;
 const message=friendlyApiMessage(error.status,error.message).trim();
 return message||fallback;
}

/** What a table should say about the fetch that feeds it. A refusal is not a failure, no data yet is not an empty
 * result, and ready means there is data and no error. Screens call this instead of writing a status literal, so a
 * table cannot be told "ready" over a fetch that failed. */
export type TableState=
 |{status:"loading"}
 |{status:"failed";error:unknown;onRetry?:(()=>void)|undefined}
 |{status:"refused"}
 |{status:"ready"};

export interface TableStateInput{
 loading:boolean;
 error:unknown;
 data:unknown;
 retry?:()=>void|undefined;
}

export function tableState({loading,error,data,retry}:TableStateInput):TableState{
 if(error)return isAccessDenied(error)?{status:"refused"}:{status:"failed",error,onRetry:retry};
 if(loading||data===null||data===undefined)return {status:"loading"};
 return {status:"ready"};
}
