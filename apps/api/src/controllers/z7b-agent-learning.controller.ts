import {Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import {AgentRolloutOperations} from '../agent-rollout.js';
import {AgentRuntimeStudio} from '../agent-runtime-studio.js';
import {BlueprintKitPackages} from '../blueprint-kit-package.js';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {PrismaService} from '../prisma.service.js';
import {WorkflowStudioService} from '../workflow-studio.service.js';

type Request={identity:VerifiedIdentity};

@Controller()
export class Z7bAgentLearningController {
 private readonly runtime:AgentRuntimeStudio;
 private readonly rollout:AgentRolloutOperations;
 private readonly packages:BlueprintKitPackages;

 constructor(db:PrismaService,studio:WorkflowStudioService){
  this.runtime=new AgentRuntimeStudio(db);
  this.rollout=new AgentRolloutOperations(db);
  this.packages=new BlueprintKitPackages(db,studio);
 }

 @Get('marketing/agents/runtime-studio')
 runtimeStudio(@Req() req:Request,@Query() query:unknown){return this.runtime.read(req.identity,query);}

 @Post('marketing/agents/runtime-studio/:id/policy')
 policy(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.rollout.savePolicy(req.identity,id,body);}

 @Post('marketing/agents/runtime-studio/rollouts')
 propose(@Req() req:Request,@Body() body:unknown){return this.rollout.propose(req.identity,body);}

 @Post('marketing/agents/runtime-studio/rollouts/:id')
 decide(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.rollout.action(req.identity,id,body);}

 @Post('marketing/agents/runtime-studio/teaching/:id')
 teaching(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.runtime.retain(req.identity,id,body);}

 @Get('marketing/studio/kit-packages')
 list(@Req() req:Request,@Query() query:unknown){return this.packages.list(req.identity,query);}

 @Post('marketing/studio/kit-packages')
 importPackage(@Req() req:Request,@Body() body:unknown){return this.packages.importPackage(req.identity,body);}

 @Post('marketing/studio/kit-packages/compile/:id')
 compile(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.packages.compilePackage(req.identity,id,body);}

 @Post('marketing/studio/kit-packages/:id/sandbox')
 sandbox(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.packages.sandbox(req.identity,id,body);}

 @Post('marketing/studio/kit-packages/:id/draft')
 draft(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.packages.materialize(req.identity,id,body);}
}
