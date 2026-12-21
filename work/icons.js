const fs=require('fs'),z=require('zlib');process.chdir(__dirname);
fs.mkdirSync('panel/icons',{recursive:true});
function u(n){const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b}
function block(type,data){let b=Buffer.concat([Buffer.from(type),data]),c=-1;for(let x of b){c^=x;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return Buffer.concat([u(data.length),b,u(~c)])}
const paths=[[[11,4],[3.5,4],[3.5,18.5],[18.5,18.5],[18.5,12]],[[4,16],[8.5,11.5],[12,15],[14,13],[18.5,17.5]],[[13,9.5],[19.5,3]],[[14.5,3],[19.5,3],[19.5,8]]];
function ink(x,y){
 if(Math.hypot(x-8,y-8)<1.45)return true;
 for(const p of paths)for(let j=1;j<p.length;j++){
  const [a,b]=p[j-1],dx=p[j][0]-a,dy=p[j][1]-b,t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
  if(Math.hypot(x-a-t*dx,y-b-t*dy)<.81)return true
 }return false
}
for(const kind of ['panel','plugin'])for(const theme of ['dark','light'])for(const scale of [1,2]){
 const n=(kind==='panel'?23:24)*scale,body=Buffer.alloc((4*n+1)*n),color=theme==='dark'?220:61;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 let a=0;for(let i=0;i<8;i++)for(let j=0;j<8;j++)a+=ink((x+(i+.5)/8)/scale,(y+(j+.5)/8)/scale);
 const offset=y*(4*n+1)+1+x*4;body.set([color,color,color,Math.round(a*255/64)],offset)
 }
 const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),block('IHDR',Buffer.concat([u(n),u(n),Buffer.from([8,6,0,0,0])])),block('IDAT',z.deflateSync(body)),block('IEND',Buffer.alloc(0))]);
 const path='panel/icons/'+kind+'-'+theme;fs.writeFileSync(path+'@'+scale+'x.png',png);if(scale===1)fs.writeFileSync(path+'.png',png)
}
