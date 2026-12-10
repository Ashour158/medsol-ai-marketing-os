import {BadRequestException,Body,Controller,Get,Param,Post,Query,Req} from '@nestjs/common';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {PrismaService} from '../prisma.service.js';
import {Y3FinanceOperations} from '../y3-finance-operations.js';

type Request={identity:VerifiedIdentity};

function rejectQuery(query:Record<string,unknown>){
 if(Object.keys(query??{}).length)throw new BadRequestException('Unexpected query fields');
}

@Controller()
export class Z6PlanningController{
 private readonly finance:Y3FinanceOperations;

 constructor(db:PrismaService){this.finance=new Y3FinanceOperations(db);}

 @Get('marketing/plans/exchange-rates')
 list(@Req() request:Request,@Query() query:Record<string,unknown>){
  rejectQuery(query);
  return this.finance.exchangeRates(request.identity);
 }

 @Post('marketing/plans/exchange-rates')
 propose(@Req() request:Request,@Query() query:Record<string,unknown>,@Body() input:unknown){
  rejectQuery(query);
  return this.finance.proposeExchangeRate(request.identity,input);
 }

 @Post('marketing/plans/exchange-rates/:id/decide')
 decide(@Req() request:Request,@Param('id') id:string,@Query() query:Record<string,unknown>,@Body() input:unknown){
  rejectQuery(query);
  return this.finance.decideExchangeRate(request.identity,id,input);
 }
}
