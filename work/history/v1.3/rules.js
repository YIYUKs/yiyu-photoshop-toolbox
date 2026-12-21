// Shared by UXP and Photoshop ExtendScript
var AssetRules = (function(){
 function clean(s){return s.replace(/^\s+|\s+$/g,"")}
 function safe(s){
  if(!s || /[\\:*?"<>|\x00-\x1f]|[. ]$|^\s|^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(s))throw Error("不安全的路径或文件名 "+s);
  return s
 }
 function size(s,ppi){
  if(s==="?")return 0;
  var n=parseFloat(s), unit=s.replace(/[\d.]/g,"").toLowerCase();
  if(!(n>0))throw Error("尺寸必须大于零");
  return n*({mm:ppi/25.4,cm:ppi/2.54,"in":ppi}[unit]||1)
 }
 function parse(s,ppi){
  s=clean(s);
  var m=/\.(png|jpe?g|gif)(\d*%?)$/i.exec(s);
  if(!m){if(/\.(webp|svg|png|jpg|jpeg|gif)\d*%?$/i.test(s))throw Error("暂不支持 "+s);return null}
  var fmt=m[1].toLowerCase().replace("jpeg","jpg"), q=m[2], a={type:fmt,quality:90,scale:1,w:0,h:0};
  if(fmt==="png" && /^(8|24|32)$/.test(q))a.bits=Number(q);
  else if(fmt==="jpg" && /^([1-9]|10|([1-9]\d?|100)%)$/.test(q))a.quality=parseInt(q,10)*(/%$/.test(q)?1:10);
  else if(q)throw Error("格式参数错误 "+s);
  s=s.slice(0,m.index);
  function prefix(t){
   var p=/^(\d*\.?\d+)%\s+/.exec(t), d=/^(\?|\d*\.?\d+(?:px|mm|cm|in)?)\s*x\s*(\?|\d*\.?\d+(?:px|mm|cm|in)?)\s+/i.exec(t);
   if(p){a.scale=Number(p[1])/100;if(!a.scale)throw Error("比例必须大于零")}
   if(d){a.w=size(d[1],ppi);a.h=size(d[2],ppi);if(!a.w&&!a.h)throw Error("缺少尺寸")}
   return p||d?t.slice((p||d)[0].length):t
  }
  var path=prefix(s).split("/"),base=path.pop();
  if(path.length&&!a.w&&!a.h&&a.scale===1)base=prefix(base);
  safe(base);
  path.push(base+"."+m[1]);
  for(var i=0;i<path.length;i++)safe(path[i]);
  a.path=path.join("/");return a
 }
 function plan(layers,ppi){
  var jobs=[],errors=[],seen={};
  function walk(list,indices){
   for(var i=0;i<list.length;i++){
    var l=list[i],name=l.name,idx=indices.concat(i),parts=name.split(/[,，+＋]/),assets=[];
    for(var j=0;j<parts.length;j++)try{
     var a=parse(parts[j],ppi);
     if(!a)continue;
     var key="$"+a.path.toLowerCase();
     if(seen[key]){seen[key].skip=true;throw Error("重名，均跳过 "+a.path)}
     seen[key]=a;assets.push(a)
    }catch(e){errors.push(name+" · "+e.message)}
    if(assets.length)jobs.push({indices:idx,name:name,assets:assets});
    if(l.layers&&l.layers.length)walk(l.layers,idx)
   }
  }
  walk(layers,[]);return {jobs:jobs,errors:errors}
 }
 function dims(a,w,h){
  var x=Math.round(a.w||(a.h?w*a.h/h:w*a.scale)),y=Math.round(a.h||(a.w?h*a.w/w:h*a.scale));
  if(!(x>=1&&y>=1&&x<=30000&&y<=30000&&x*y<=200000000))throw Error("尺寸超限 "+x+"×"+y);
  return [x,y]
 }
 return {plan:plan,dims:dims,safe:safe}
})();
if(typeof module!=="undefined")module.exports=AssetRules;
