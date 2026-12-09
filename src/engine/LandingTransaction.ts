import type {Platform} from '../types';
import type {MathChallengeEngine} from '../math/MathChallengeEngine';
import type {MathChallengeResult} from '../math/mathTypes';

export interface LandingDecision {correct:boolean;replay:boolean;regenerate:boolean;result?:MathChallengeResult}
/** Math engine remains the sole commit authority. Physical movement, score,
 * particles and audio are applied by the host only after this decision. */
export function resolveLandingMath(math:MathChallengeEngine,p:Platform,gravity:boolean,divergent:boolean):LandingDecision{
 const replay=gravity&&p.rowIdx<=math.getCommittedRow();
 if(!p.challengeId||!p.optionId)return {correct:p.isCorrect,replay,regenerate:false};
 const result=replay?math.evaluateEarnedAnswer(p.challengeId,p.optionId):math.resolveAnswer(p.challengeId,p.optionId);
 const resolved=math.getChallenge(p.challengeId);
 return {correct:result.correct,replay,regenerate:divergent&&result.correct&&!!resolved&&resolved.sequenceStateAfter!==math.getCommittedState(),result};
}
export function landingOperand(math:MathChallengeEngine,p:Platform,replay:boolean){
 return replay?math.getChallengeForRow(p.rowIdx)?.sequenceStateAfter:math.getCommittedState();
}
