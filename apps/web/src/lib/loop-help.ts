import {loopIndex} from "./daily-loop";

export const guides=[
 ["brief","Start with the highest priority item you can act on. Choose a campaign to continue its work."],
 ["plan","Choose an approved objective, then save a campaign and review its strategy."],
 ["content","Choose a campaign in Copy variants, save the draft and submit it for review."],
 ["review","Open the earliest deadline and give a reason for your decision. A different person must review your own submissions."],
 ["schedule","Prepare an approved campaign and creative in the sandbox. Check the posting schedule. Nothing is sent or published."],
 ["report","Choose a report and date range, then run it. Simulated results are labelled."]
] as const;
export function guideHref(id:string,language:"ar"|"en"){
 const guide=guides[loopIndex(id)];
 return guide?"/help/"+language+"/"+guide[0]:undefined;
}
