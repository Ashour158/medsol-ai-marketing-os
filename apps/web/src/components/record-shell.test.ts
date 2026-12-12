import {describe,expect,it} from "vitest";
import {
 actionReasonMissing,
 headerShowsStatus,
 railBeforeMain,
 stateRole,
 offersRetry,
 railPlacement,
 RAIL_INLINE_MIN_WIDTH,
 resolveState,
 showsWaitingRail,
 sortedActivity,
 splitActions,
 visibleRelatedGroups,
 type RecordView,
} from "./record-shell/index";

const identity={kind:"campaign" as const,typeLabel:"Campaign",id:"CMP-2041",title:"Ramadan family bundle",tone:"emerald" as const};

function view(over:Partial<RecordView>={}):RecordView{
 return {
  identity,
  details:[{label:"Objective",value:"Grow household trial in Cairo and Giza"}],
  actions:[{id:"approve",label:"Approve budget",intent:"primary",available:true}],
  related:[{heading:"Approvals",items:[{id:"a1",label:"Budget increase",kind:"Approval"}]}],
  activity:[{id:"e1",title:"Raised the budget",actor:"Hala Mansour",kind:"Changed",at:"2026-12-10T12:00:00Z"}],
  waiting:[{id:"w1",label:"Budget approval",detail:"Finance director",due:"2026-12-13T12:00:00Z"}],
  ...over,
 };
}

describe("record shell states",()=>{
 it("loading is its own state and never an empty record",()=>{
  const s=resolveState({loading:true});
  expect(s.name).toBe("loading");
  expect(s.name).not.toBe("empty");
 });

 it("a failed load is reported as failed and is retryable, never as an empty record",()=>{
  const s=resolveState({error:"Calendar unavailable"});
  expect(s.name).toBe("failed");
  expect(offersRetry(s)).toBe(true);
  expect(s.name).not.toBe("empty");
 });

 it("a refusal means the record cannot be read, and it names the permission",()=>{
  const s=resolveState({refusal:{permission:"campaign:approve"}});
  expect(s.name).toBe("refused");
  expect(offersRetry(s)).toBe(false);
  if(s.name==="refused")expect(s.permission).toBe("campaign:approve");
 });

 it("no access is the record type not being open, so it names no permission",()=>{
  const s=resolveState({noAccess:{}});
  expect(s.name).toBe("no-access");
  expect(offersRetry(s)).toBe(false);
  expect(s.name).not.toBe("refused");
  expect("permission" in s).toBe(false);
 });

 it("announces a state that replaces content, and only a failure interrupts",()=>{
  expect(stateRole({name:"failed",message:"x",retryable:true})).toBe("alert");
  expect(stateRole({name:"refused",permission:"p",message:"",retryable:false})).toBe("status");
  expect(stateRole({name:"no-access",message:"",retryable:false})).toBe("status");
  expect(stateRole({name:"deleted",deletedAt:"2026-12-04T00:00:00Z",retryable:false})).toBe("status");
  // A state that replaces content is never silent.
  for(const s of [{name:"refused",permission:"p",message:"",retryable:false} as const,
                  {name:"no-access",message:"",retryable:false} as const,
                  {name:"deleted",deletedAt:"2026-12-04T00:00:00Z",retryable:false} as const])
   expect(stateRole(s)).not.toBe("note");
 });

 it("a deleted record keeps no status badge in its header",()=>{
  expect(headerShowsStatus({name:"deleted",deletedAt:"2026-12-04T00:00:00Z",retryable:false})).toBe(false);
  expect(headerShowsStatus({name:"ready",retryable:false})).toBe(true);
 });

 it("a successfully loaded record with nothing recorded is empty",()=>{
  const s=resolveState({view:view({details:[],actions:[],related:[],activity:[],waiting:[]})});
  expect(s.name).toBe("empty");
  expect(resolveState({view:view()}).name).toBe("ready");
 });

 it("a deleted record is gone rather than empty",()=>{
  const s=resolveState({deletedAt:"2026-12-04T00:00:00Z"});
  expect(s.name).toBe("deleted");
  expect(s.name).not.toBe("empty");
 });

 it("orders the states so a refusal outranks a failure and a failure outranks emptiness",()=>{
  expect(resolveState({error:"boom",refusal:{permission:"p"}}).name).toBe("refused");
  expect(resolveState({error:"boom",view:view({details:[],actions:[],related:[],activity:[]})}).name).toBe("failed");
 });
});

describe("waiting rail",()=>{
 it("exists only when something is waiting",()=>{
  expect(showsWaitingRail(view())).toBe(true);
  expect(showsWaitingRail(view({waiting:[]}))).toBe(false);
  expect(showsWaitingRail(null)).toBe(false);
 });

 it("moves under the header below the inline width",()=>{
  expect(railPlacement(RAIL_INLINE_MIN_WIDTH)).toBe("beside");
  expect(railPlacement(RAIL_INLINE_MIN_WIDTH-1)).toBe("under-header");
 });

 it("is first in the DOM exactly when it is under the header",()=>{
  expect(railBeforeMain("under-header")).toBe(true);
  expect(railBeforeMain("beside")).toBe(false);
 });
});

describe("actions",()=>{
 it("keeps an unavailable verb with its reason",()=>{
  const actions=[{id:"archive",label:"Archive campaign",intent:"danger" as const,available:false,reason:"Live work is archived after close-out."}];
  const {enabled,disabled}=splitActions(actions);
  expect(enabled).toHaveLength(0);
  expect(disabled).toHaveLength(1);
  expect(actionReasonMissing(actions)).toHaveLength(0);
 });

 it("reports a disabled verb that would render without a reason",()=>{
  expect(actionReasonMissing([{id:"x",label:"X",intent:"secondary",available:false}])).toEqual(["x"]);
 });
});

describe("regions",()=>{
 it("drops a related group with no links instead of rendering an empty heading",()=>{
  expect(visibleRelatedGroups([{heading:"Assets",items:[]},{heading:"Approvals",items:[{id:"a",label:"A",kind:"Approval"}]}])).toHaveLength(1);
 });

 it("sorts activity newest first and keeps an unparseable instant last",()=>{
  const rows=sortedActivity([
   {id:"old",title:"old",actor:"a",kind:"Changed",at:"2026-12-01T00:00:00Z"},
   {id:"new",title:"new",actor:"a",kind:"Changed",at:"2026-12-10T00:00:00Z"},
   {id:"bad",title:"bad",actor:"a",kind:"Changed",at:"not-a-date"},
  ]);
  expect(rows.map(r=>r.id)).toEqual(["new","old","bad"]);
 });
});
