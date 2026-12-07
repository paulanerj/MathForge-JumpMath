import type {MathChallenge,MathAnswerOption} from './mathTypes';
/** A versioned, non-executable arithmetic representation. Two different expressions
 * may converge to the same authoritative value and subsequent sequence state.
 * Route properties depend only on lane, never on correctness. */
export interface RouteExpression {left:number;op:'+'|'-';right:number}
export interface RouteChoice {schema:'jumpmath-route/v1';expression:RouteExpression;reward:0|1|2;supportSeconds:null|4|5}
export function evaluateExpression(e:RouteExpression):number {
 if(!Number.isSafeInteger(e.left)||!Number.isSafeInteger(e.right)||e.right<0||!['+','-'].includes(e.op))throw Error('Invalid route expression');
 const value=e.op==='+'?e.left+e.right:e.left-e.right;
 if(!Number.isSafeInteger(value))throw Error('Unsafe route result');return value;
}
export const expressionText=(e:RouteExpression)=>`${e.left}${e.op==='-'?'−':'+'}${e.right}`;
export function routeForLane(row:number,lane:number,value:number):RouteChoice {
 const tier=((row+lane)%3) as 0|1|2,delta=lane+1;
 // All choices use expressions; no special glyph or appearance identifies the answer.
 const expression:RouteExpression=lane===1?{left:value+delta,op:'-',right:delta}:{left:value-delta,op:'+',right:delta};
 return {schema:'jumpmath-route/v1',expression,reward:tier,supportSeconds:tier===0?null:tier===1?5:4};
}
export const isBranchRow=(row:number)=>row>0&&row%3===2;
export function branchChallenge(challenge:MathChallenge,row:number):MathChallenge {
 if(challenge.exhausted||!isBranchRow(row)||challenge.options.length!==3||typeof challenge.correctAnswer!=='number'||!Number.isSafeInteger(challenge.correctAnswer)||challenge.options.some(o=>typeof o.value!=='number'||!Number.isSafeInteger(o.value)))return challenge;
 const original=challenge.options.findIndex(o=>o.isCorrect);if(original<0||challenge.options.filter(o=>o.isCorrect).length!==1)return challenge;
 const alternate=(original+1)%3;
 const options:MathAnswerOption[]=challenge.options.map((o,i)=>{
  const value=i===alternate?challenge.correctAnswer as number:o.value as number;
  const route=routeForLane(row,i,value);const evaluated=evaluateExpression(route.expression);
  const isCorrect=evaluated===challenge.correctAnswer;
  return {...o,id:i===alternate?`${challenge.id}_route_alt`:o.id,value:evaluated,isCorrect,errorModel:isCorrect?undefined:o.errorModel,metadata:{...o.metadata,rawValue:evaluated,isCorrect},route};
 });
 return {...challenge,options};
}
/** Validate the math at commitment, not merely a visual flag. */
export function validateRouteOption(option:MathAnswerOption,answer:number|string):boolean {
 if(!option.route)return option.isCorrect;
 try{return evaluateExpression(option.route.expression)===option.value&&option.value===answer;}catch{return false;}
}
