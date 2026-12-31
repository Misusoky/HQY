// Usage: node tools/mint-paid-ink.mjs 1000 5 <new-private-directory>
// Both files are private. Never commit or deploy the plaintext fulfillment file.
import { randomBytes,createHash } from 'node:crypto';
import { mkdirSync,writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const [units,count,out]=process.argv.slice(2);
if(!['1000','3000'].includes(units)||!/^([1-9]|[1-4][0-9]|50)$/.test(count??'')||!out)
  throw Error('Usage: node tools/mint-paid-ink.mjs 1000|3000 1..50 <new-private-directory>');
const dir=resolve(out);mkdirSync(dir,{mode:0o700});
const at=Date.now(), rows=[], plain=[];
const alphabet='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
for(let i=0;i<Number(count);i++){
  const secret=randomBytes(16).toString('hex').toUpperCase();
  const bits=Array.from(Buffer.from(secret,'hex'),n=>n.toString(2).padStart(8,'0')).join('')+'00';
  const printable=bits.match(/.{5}/g).map(x=>alphabet[parseInt(x,2)]).join('');
  const digest=createHash('sha256').update('hqy-paid-v1:HQY'+secret).digest('hex');
  plain.push(printable);rows.push(`('${digest}',${at},${Number(units)*1000})`);
}
writeFileSync(resolve(dir,'交付码.txt'),plain.join('\n')+'\n',{mode:0o600,flag:'wx'});
writeFileSync(resolve(dir,'导入.sql'),'INSERT INTO trial_paid_ink_codes(digest,added_at,amount) VALUES\n'+rows.join(',\n')+';\n',{mode:0o600,flag:'wx'});
console.log('Created '+plain.length+' unique codes plus server-side import; no plaintext printed.');
