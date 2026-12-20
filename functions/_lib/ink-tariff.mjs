// Ledger unit: 1,000 micros = one 笔墨. Same usage: 徽墨 is 1.25 × 松烟墨.
export function inkQuote(usage,type){
  const native=usage?.billing_usage?.claude_usage;
  const total=native?(native.input_tokens??NaN)+(native.cache_creation_input_tokens??0)+(native.cache_read_input_tokens??0):usage?.prompt_tokens;
  const cached=native?(native.cache_read_input_tokens??0):usage?.prompt_cache_hit_tokens??usage?.prompt_tokens_details?.cached_tokens??0;
  const output=native?native.output_tokens:usage?.completion_tokens;
  if([total,cached,output].some(v=>!Number.isSafeInteger(v)||v<0)||cached>total||(!total&&!output))return 0;
  const base=Math.min(19_200,Math.max(1000,Math.ceil(((total-cached)*5+cached+output*30)/10)));
  return type==='hui'?Math.ceil(base*5/4):base;
}
