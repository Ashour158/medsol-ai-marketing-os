import {BadRequestException} from '@nestjs/common';

type Scalar=string|number|boolean|null;
type Operand={literal:Scalar}|{field:string};
const comparisons=['eq','ne','lt','lte','gt','gte'] as const;
type Comparison=typeof comparisons[number];
export type FieldExpression=
 | {op:'and'|'or';args:FieldExpression[]}
 | {op:'not';arg:FieldExpression}
 | {op:Comparison;left:Operand;right:Operand};

function fields(value:unknown,names:readonly string[]):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new BadRequestException('Expected an expression object');
 const object=value as Record<string,unknown>;
 if(Object.keys(object).length!==names.length||names.some(name=>!Object.hasOwn(object,name)))
  throw new BadRequestException('Invalid expression keys');
 return object;
}

function operand(raw:unknown,known?:ReadonlySet<string>):Operand{
 if(raw&&typeof raw==='object'&&Object.hasOwn(raw,'field')){
  const {field}=fields(raw,['field']);
  if(typeof field!=='string'||!/^[a-z][a-z0-9_]{1,49}$/.test(field)||(known&&!known.has(field)))
   throw new BadRequestException('Unknown custom field reference');
  return {field};
 }
 const {literal}=fields(raw,['literal']);
 if(literal===null||typeof literal==='boolean')return {literal};
 if(typeof literal==='string'&&literal.length<=2000)return {literal};
 if(typeof literal==='number'&&Number.isFinite(literal)&&Math.abs(literal)<=1e12)return {literal};
 throw new BadRequestException('Invalid bounded expression literal');
}

export function parseFieldExpression(raw:unknown,known?:ReadonlySet<string>):FieldExpression{
 let count=0;
 const visit=(node:unknown,depth:number):FieldExpression=>{
  if(++count>40||depth>8)throw new BadRequestException('Expression exceeds size or depth limit');
  const op=node&&typeof node==='object'&&Object.hasOwn(node,'op')?(node as {op:unknown}).op:null;
  if(op==='not')return {op,arg:visit(fields(node,['op','arg']).arg,depth+1)};
  if(op==='and'||op==='or'){
   const {args}=fields(node,['op','args']);
   if(!Array.isArray(args)||args.length<2||args.length>8)throw new BadRequestException('Expected 2 to 8 expression arguments');
   return {op,args:args.map(child=>visit(child,depth+1))};
  }
  if(!comparisons.includes(op as Comparison))throw new BadRequestException('Unsupported expression operator');
  const {left,right}=fields(node,['op','left','right']);
  return {op:op as Comparison,left:operand(left,known),right:operand(right,known)};
 };
 return visit(raw,1);
}

export function matchesFieldExpression(expression:FieldExpression,values:Readonly<Record<string,Scalar>>):boolean{
 const read=(value:Operand):Scalar=>'literal' in value?value.literal:Object.hasOwn(values,value.field)?values[value.field]??null:null;
 if('args' in expression){
  return expression.op==='and'
   ?expression.args.every(arg=>matchesFieldExpression(arg,values))
   :expression.args.some(arg=>matchesFieldExpression(arg,values));
 }
 if(expression.op==='not')return !matchesFieldExpression(expression.arg,values);
 const left=read(expression.left);
 const right=read(expression.right);
 if(expression.op==='eq')return left===right;
 if(expression.op==='ne')return left!==right;
 let order:number;
 if(typeof left==='number'&&typeof right==='number')order=left-right;
 else if(typeof left==='string'&&typeof right==='string')order=left<right?-1:left>right?1:0;
 else return false;
 if(expression.op==='lt')return order<0;
 if(expression.op==='lte')return order<=0;
 if(expression.op==='gt')return order>0;
 return order>=0;
}
