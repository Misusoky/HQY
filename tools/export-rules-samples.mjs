// 由当前工作树生成本地合成档。导出旧专档时，在 v513 工作树内执行本脚本。
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {samples,validateSample} from './rules-samples.mjs';

if(process.argv.length!==3)throw Error('用法 node tools/export-rules-samples.mjs <本地目录>');
const dir=resolve(process.argv[2]);
mkdirSync(dir,{recursive:true});
const list=samples();
for(const row of list)validateSample(row);
for(const {name,data} of list){
  const file=resolve(dir,name);
  writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
  console.log(file);
}
