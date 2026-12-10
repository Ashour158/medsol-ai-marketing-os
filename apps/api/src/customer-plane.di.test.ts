// Blueprint: E51/WF100/WF101
import 'reflect-metadata';
import {describe,expect,it} from 'vitest';
import {CustomerPlaneService} from './customer-plane.service.js';
import {PrismaService} from './prisma.service.js';

describe('CustomerPlaneService dependency injection',()=>{
 it('declares the database client as a real injection token, so the Nest container can resolve it at boot',()=>{
  // A type-only import is erased at compile time, leaving `Object`/`Function` here and failing at application start.
  expect(Reflect.getMetadata('design:paramtypes',CustomerPlaneService)).toEqual([PrismaService]);
 });
});
