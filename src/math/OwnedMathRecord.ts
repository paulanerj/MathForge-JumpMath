/**
 * A registered mode hands the session plain structured-cloneable data.
 * Clone first so freezing cannot freeze a mode's own source object. Built-in
 * sequence states are numbers. Published challenge records are read-only at
 * runtime; never use renderer mutation to change mathematical authority.
 */
export function ownMathRecord<T>(record:T):T{
 const copy=structuredClone(record);
 const seen=new WeakSet<object>();
 function freeze(value:unknown){
  if(!value||typeof value!=='object'||seen.has(value))return;
  seen.add(value);
  if(!Array.isArray(value)&&Object.getPrototypeOf(value)!==Object.prototype&&Object.getPrototypeOf(value)!==null)throw Error('Mathematical records must be plain data');
  for(const child of Object.values(value))freeze(child);
  Object.freeze(value);
 }
 freeze(copy);return copy;
}
