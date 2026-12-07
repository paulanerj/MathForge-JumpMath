import type {MathChallenge,MathAnswerOption} from './mathTypes';
/** Descriptive arithmetic workload, NOT a calibrated learner difficulty score.
 * Route rewards and correctness are deliberately excluded from the features. */
export function routeWorkload(option:MathAnswerOption,challenge:MathChallenge,nextState:unknown){
 const e=option.route?.expression;if(!e)return null;
 const max=Math.max(Math.abs(e.left),Math.abs(e.right),Math.abs(Number(option.value)));
 const units=e.op==='+'?Math.abs(e.left)%10+Math.abs(e.right)%10>=10:Math.abs(e.left)%10<Math.abs(e.right)%10;
 const target=challenge.metadata?.target;
 return {operator:e.op,negativeOperand:e.left<0||e.right<0,placeValueDigits:String(max).length,unitsRegrouping:units,nextComplement:challenge.modeId==='SUM_TO'&&typeof target==='number'&&typeof nextState==='number'?target-nextState:null};
}
