const fs=require('fs'),cp=require('child_process');
process.chdir(__dirname);
const manifest=require('./panel/manifest.json'),files={};
const list=['manifest.json','index.html','main.js','rules.js',...fs.readdirSync('panel/icons').filter(s=>s.endsWith('.png')).map(s=>'icons/'+s)];
for(const f of list)files[f]=fs.readFileSync('panel/'+f).toString('hex');
for(const icon of [...manifest.icons,...manifest.entrypoints[0].icons]){
 for(const scale of icon.scale){
  const data=Buffer.from(files[icon.path.replace('.png','@'+scale+'x.png')],'hex');
  if(data.readUInt32BE(16)!==icon.width*scale||data.readUInt32BE(20)!==icon.height*scale)throw Error('icon')
 }
}
const template=fs.readFileSync('uxp-install.jsx','utf8');
const old=Object.fromEntries(list.map(f=>[f,fs.readFileSync('history/v1.3/'+f).toString('hex')]));
const install=template.replace('__PAYLOAD__',JSON.stringify(files)).replace('__OLD__',JSON.stringify(old));
const path=require('node:path'),crypto=require('node:crypto');
const version=manifest.version;
if(version!==require('../package.json').version)throw Error('Version mismatch');
const dist=path.resolve('../dist'),name='Yiyu-Toolbox-'+version;
fs.mkdirSync(dist,{recursive:true});
const jsx=name+'-Mac.jsx',ccx=name+'.ccx',guide='INSTALL.txt';
fs.writeFileSync(path.join(dist,jsx),'\ufeff'+install);
const temp=fs.mkdtempSync(path.join(dist,'build-'));
cp.execFileSync('zip',['-X','-q',path.join(temp,ccx),...list],{cwd:'panel'});
fs.renameSync(path.join(temp,ccx),path.join(dist,ccx));
fs.rmdirSync(temp);
fs.writeFileSync(path.join(dist,guide),fs.readFileSync('intro14.txt','utf8').replace('乙羽工具箱-1.4-拖到PS安装.jsx',jsx).replace('以下为旧版说明。','首次安装也可使用同一 JSX 文件，或在 Creative Cloud 中安装 CCX。'));
const sums=[jsx,ccx,guide].map(file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(dist,file))).digest('hex')+'  '+file);
fs.writeFileSync(path.join(dist,'SHA256SUMS.txt'),sums.join('\n')+'\n');
console.log(sums.join('\n'));
