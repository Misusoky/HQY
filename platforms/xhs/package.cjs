/* Deterministic ZIP, no directory entries or extra metadata. Never uploads. */
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const [rootArg,fileArg]=process.argv.slice(2);
if(!rootArg||!fileArg)throw Error('Usage: node platforms/xhs/package.cjs <built-directory> <new-zip>');
const root=path.resolve(rootArg),dest=path.resolve(fileArg);if(fs.existsSync(dest)||dest.startsWith(root+path.sep))throw Error('Output must be a new ZIP outside input.');
const entries=[];function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else if(e.isFile()){const n=path.relative(root,f).replaceAll('\\','/');if(n.split('/').some(x=>!x||x.startsWith('.')||x==='..'))throw Error('Unsafe path '+n);entries.push({f,n});}else throw Error('Unsafe entry '+f)}}walk(root);
entries.sort((a,b)=>a.n.localeCompare(b.n,'en'));
if(entries.length>200||!entries.some(e=>e.n==='index.html'))throw Error('Invalid entry count or missing index.html');
const local=[],central=[];let offset=0,raw=0;
for(const e of entries){
 const name=Buffer.from(e.n),data=fs.readFileSync(e.f);raw+=data.length;const compressed=zlib.deflateRawSync(data,{level:9});const method=compressed.length<data.length?8:0,body=method?compressed:data,crc=zlib.crc32(data)>>>0;
 const a=Buffer.alloc(30);a.writeUInt32LE(0x04034b50,0);a.writeUInt16LE(20,4);a.writeUInt16LE(0x800,6);a.writeUInt16LE(method,8);a.writeUInt16LE(0x5d9f,12);a.writeUInt32LE(crc,14);a.writeUInt32LE(body.length,18);a.writeUInt32LE(data.length,22);a.writeUInt16LE(name.length,26);
 const b=Buffer.alloc(46);b.writeUInt32LE(0x02014b50,0);b.writeUInt16LE(20,4);b.writeUInt16LE(20,6);b.writeUInt16LE(0x800,8);b.writeUInt16LE(method,10);b.writeUInt16LE(0x5d9f,14);b.writeUInt32LE(crc,16);b.writeUInt32LE(body.length,20);b.writeUInt32LE(data.length,24);b.writeUInt16LE(name.length,28);b.writeUInt32LE(offset,42);
 local.push(a,name,body);central.push(b,name);offset+=a.length+name.length+body.length;
}
const dir=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);
const zip=Buffer.concat([...local,dir,end]);if(raw>30*1024*1024||zip.length>10_000_000)throw Error('ZIP exceeds platform size limit: '+zip.length+' / expanded '+raw);fs.writeFileSync(dest,zip,{flag:'wx'});
console.log(JSON.stringify({files:entries.length,bytes:zip.length,expanded:raw,sha256:crypto.createHash('sha256').update(zip).digest('hex'),output:dest},null,2));