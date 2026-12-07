import type {StemMix} from './StemTransport';
/** Portable, bounded musical response curves. No executable content or audio assets. */
export const CURVE_ROLES=['pressure','fluency','achievement'] as const;
export type CurveRole=typeof CURVE_ROLES[number];
export type ArrangementProfile={schema:'jumpmath-arrangement/v1';bed:number;curves:Record<CurveRole,number[]>};
export const defaultArrangement=():ArrangementProfile=>({schema:'jumpmath-arrangement/v1',bed:.32,curves:{pressure:[0,.07,.14,.21,.28],fluency:[0,.07,.14,.21,.28],achievement:[0,.0575,.115,.1725,.23]}});
const unit=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1;
export function validateArrangement(raw:unknown):ArrangementProfile{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid arrangement');const r=raw as ArrangementProfile;
 if(r.schema!=='jumpmath-arrangement/v1'||Object.keys(r).some(k=>!['schema','bed','curves'].includes(k))||!unit(r.bed)||!r.curves||typeof r.curves!=='object'||Object.keys(r.curves).some(k=>!CURVE_ROLES.includes(k as CurveRole)))throw Error('Invalid arrangement envelope');
 for(const role of CURVE_ROLES)if(!Array.isArray(r.curves[role])||r.curves[role].length!==5||!r.curves[role].every(unit))throw Error('Each curve requires five gains in [0,1]');
 return {schema:r.schema,bed:r.bed,curves:{pressure:[...r.curves.pressure],fluency:[...r.curves.fluency],achievement:[...r.curves.achievement]}};
}
function sample(keys:number[],v:number){const u=Number.isFinite(v)?Math.max(0,Math.min(1,v))*4:0;const i=Math.min(3,Math.floor(u));return keys[i]+(keys[i+1]-keys[i])*(u-i);}
/** Sum-limited output retains relative balance while bounding aggregate gain. */
export function arrangementMix(profile:ArrangementProfile,pressure:number,fluency:number,achievement:number):StemMix{
 const mix={bed:profile.bed,pressure:sample(profile.curves.pressure,pressure),fluency:sample(profile.curves.fluency,fluency),achievement:sample(profile.curves.achievement,achievement)};
 const sum=mix.bed+mix.pressure+mix.fluency+mix.achievement;if(sum>1)for(const role of ['bed',...CURVE_ROLES] as const)mix[role]/=sum;return mix;
}
