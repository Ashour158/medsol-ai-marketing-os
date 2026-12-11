import {describe,expect,it,vi} from 'vitest';
import type {Prisma} from '@prisma/client';
import type {ApprovalObjectType,PermissionId} from '@medsol/contracts';
import {comparableBudget} from './configured-approval-gates.js';
import {snapshotApprovalSteps} from './c1-approval-steps.js';

const cases:[ApprovalObjectType,PermissionId][]=[
 ['PUBLICATION','campaign:approve'],['BUDGET','budget:manage'],['EMAIL_SEND','email:release'],
 ['PRICE_OFFER','budget:manage'],['CUSTOM_MOMENT','calendar:manage'],
];
describe('R5g configured approval snapshots',()=>{
 it.each(cases)('snapshots %s against a persisted authority and amount',async(objectType,permission)=>{
  const findMany=vi.fn().mockResolvedValue([{ruleId:'independent-cost',name:'Independent cost check',objectType,enabled:true,
   when:{budgetAboveMinor:100,budgetCurrency:'KWD'},require:{permission,approvals:2,level:2}}]);
  const tx={approvalRuleDefinition:{findMany}} as unknown as Prisma.TransactionClient;
  const base={objectType,risk:'R2' as const,budgetCurrency:'KWD'};
  expect(await snapshotApprovalSteps(tx,'org', {...base,budgetMinor:101},'requester',true))
   .toMatchObject([{ruleId:'independent-cost',permission,approvals:2,level:2},{ruleId:'platform-floor',approvals:1}]);
  expect(await snapshotApprovalSteps(tx,'org', {...base,budgetMinor:100},'requester',true)).toEqual([]);
  expect(await snapshotApprovalSteps(tx,'org', {objectType,risk:'R2'},'requester',true)).toHaveLength(2);
  expect(findMany).toHaveBeenCalledWith(expect.objectContaining({where:{organizationId:'org',objectType,enabled:true}}));
 });
 it('uses integer minor units and leaves mixed currencies unknown',()=>{
  expect(comparableBudget([{currency:'KWD',plannedMinor:11},{currency:'KWD',plannedMinor:120}])).toEqual({budgetCurrency:'KWD',budgetMinor:131});
  expect(comparableBudget([{currency:'KWD',plannedMinor:11},{currency:'JPY',plannedMinor:120}])).toEqual({});
 });
});
