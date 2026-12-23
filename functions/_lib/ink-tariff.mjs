// Ledger unit: 1,000 micros = one 笔墨. Use peak reference rates and a 85% markup.
const price=(micros,type)=>type==='hui'?Math.ceil(micros*5/4):micros;
export function inkReservation(providerMicros,type){
  return price(Math.max(1000,Math.ceil(providerMicros*37/20)),type);
}
export function inkQuote(usage,type){
  const native=usage?.billing_usage?.claude_usage;
  const total=native?(native.input_tokens??NaN)+(native.cache_creation_input_tokens??0)+(native.cache_read_input_tokens??0):usage?.prompt_tokens;
  const cached=native?(native.cache_read_input_tokens??0):usage?.prompt_cache_hit_tokens??usage?.prompt_tokens_details?.cached_tokens??
    (Number.isSafeInteger(usage?.prompt_cache_miss_tokens)?total-usage.prompt_cache_miss_tokens:0);
  const output=native?native.output_tokens:usage?.completion_tokens;
  if([total,cached,output].some(v=>!Number.isSafeInteger(v)||v<0)||cached>total||(!total&&!output))return 0;
  return price(Math.max(1000,Math.ceil(((total-cached)*50+cached+output*200)*37/500)),type);
}
