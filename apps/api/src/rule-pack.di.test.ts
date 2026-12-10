// Blueprint: E53/WF106
import 'reflect-metadata';
import {describe,expect,it} from 'vitest';
import {RulePackService} from './rule-pack.service.js';
import {PrismaService} from './prisma.service.js';

describe('RulePackService dependency injection',()=>{
 it('declares the database client as a real injection token, so the Nest container can resolve it at boot',()=>{
  // A type-only import is erased at compile time, leaving `Object`/`Function` here and failing at application start.
  expect(Reflect.getMetadata('design:paramtypes',RulePackService)).toEqual([PrismaService]);
 });
});
