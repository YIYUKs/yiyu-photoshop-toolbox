const {app,core,action,constants}=require('photoshop');
const fs=require('uxp').storage.localFileSystem;
const rules=require('./rules.js');
const el=id=>document.getElementById(id);
const show=(id,msg)=>{el(id).textContent=String(msg)};
let parent=null,watch=null,busy=false,pending='',last='',polling=false;
const active=()=>app.documents.length?app.activeDocument:null;
const folderName=d=>rules.safe(d.name.replace(/\.[^.]+$/,'')+'-assets');
async function child(dir,name){
 const found=(await dir.getEntries()).find(f=>f.name===name);
 if(!found)return dir.createFolder(name);
 if(!found.isFolder)throw Error(name+' 已被文件占用');
 return found;
}
// Measure the target mask before merging. Ancestor masks still affect compositing.
async function maskBounds(d,layer){
 const [meta]=await action.batchPlay([{_obj:'get',_target:[{_ref:'layer',_id:layer.id}]}],{});
 if(meta._obj==='error')throw Error(meta.message);
 if(!meta.hasUserMask||meta.userMaskEnabled===false)return null;
 const [selected,loaded]=await action.batchPlay([
  {_obj:'select',_target:[{_ref:'layer',_id:layer.id}],makeVisible:false},
  {_obj:'set',_target:[{_ref:'channel',_property:'selection'}],to:{_ref:'channel',_enum:'channel',_value:'mask'}}
 ],{});
 if(!loaded||selected._obj==='error'||loaded._obj==='error')throw Error('无法载入图层蒙版');
 const b=d.selection.bounds;
 const frame=b&&{left:Math.max(0,Math.floor(b.left)),top:Math.max(0,Math.floor(b.top)),right:Math.min(d.width,Math.ceil(b.right)),bottom:Math.min(d.height,Math.ceil(b.bottom))};
 await d.selection.deselect();
 if(!frame||frame.right<=frame.left||frame.bottom<=frame.top)return null;
 return frame
}
async function render(src,job,a,root,ctx){
 if(a.bits===8)throw Error('PNG8 请使用附带的 JSX 版');
 const d=src,host=ctx.hostControl;
 if(!host||!host.suspendHistory||!host.resumeHistory)throw Error('无法安全回滚，导出已停止');
 if(app.activeDocument.id!==d.id)throw Error('活动文档变化');
 const before=stamp(d),saved=d.saved;
 const sid=await host.suspendHistory({documentID:d.id,name:'乙羽临时渲染'});
 if(!sid||sid===4294967295||sid.suspensionID===4294967295)throw Error('当前历史记录由其他操作占用，请稍后导出');
 try{
  let list=d.layers,layer;
  for(let i=0;i<job.indices.length;i++){
   const n=job.indices[i];layer=list[n];
   for(let j=0;j<list.length;j++)if(j!==n&&list[j].visible)list[j].visible=false;
   layer.visible=true;
   if(i+1<job.indices.length)list=layer.layers;
  }
  if(layer.name!==job.name)throw Error('图层顺序变化');
  await d.selection.deselect();
  const frame=await maskBounds(d,layer);
  await d.createLayer({name:'_blank'});
  await d.mergeVisibleLayers();
  if(frame){
   if(frame.left||frame.top||frame.right!==d.width||frame.bottom!==d.height)await d.crop(frame);
  }else await d.trim(constants.TrimType.TRANSPARENT,true,true,true,true);
  if(d.mode!==constants.DocumentMode.RGB)await d.changeMode(constants.ChangeMode.RGB);
  if(d.bitsPerChannel!==constants.BitsPerChannelType.EIGHT)d.bitsPerChannel=constants.BitsPerChannelType.EIGHT;
  const [w,h]=rules.dims(a,d.width,d.height);
  if(w!==d.width||h!==d.height)await d.resizeImage(w,h);
  if(a.type==='jpg'||a.bits===24)await d.flatten();
  if(ctx.isCancelled)return;
  const parts=a.path.split('/'),name=parts.pop();
  let dir=root;
  for(const part of parts)dir=await child(dir,part);
  const file=await dir.createFile(name,{overwrite:true});
  if(a.type==='jpg')await d.saveAs.jpg(file,{quality:Math.round(a.quality*0.12)},true);
  else if(a.type==='gif')await d.saveAs.gif(file,{transparency:true},true);
  else await d.saveAs.png(file,{},true);
 }finally{
  await host.resumeHistory(sid,false);
  if(app.activeDocument.id!==d.id||stamp(d)!==before||saved!==d.saved)throw Error('文档状态发生变化，已停止导出')
 }
}
let dirty=false,mode='',queued=false,shown='',reading=false,saveAvailable=false;
const dirs=new Map();
// A tool page can be hidden without tearing down its service. Only init() owns
// Photoshop listeners. Add routes here and matching sections in index.html.
const tools=[
 {id:'assets',title:'生成图像资源',detail:'按图层名称导出',symbol:'↗'},
 {id:'check',title:'资源命名检查',detail:'预览文件名与冲突',symbol:'≡',open:inspectNames}
];
let page='home',listenerName='',lastResult='';
function inspectNames(){
 const d=active();
 if(busy){show('summary','正在导出，完成后请刷新');show('results','');return}
 show('results','');
 if(!d){show('summary','请先打开文档');return}
 try{
  const plan=rules.plan(d.layers,d.resolution),paths=[];
  for(const job of plan.jobs)for(const a of job.assets)if(!a.skip)paths.push(a.path);
  show('summary',paths.length+' 个输出名称 · '+plan.errors.length+' 项命名问题');
  show('results',(plan.errors.length?'请检查\n'+plan.errors.join('\n')+'\n\n':'')+
   (paths.length?paths.join('\n'):'未找到可导出的名称。试试 logo.png'));
 }catch(e){show('summary',e.message)}
}
function go(id){
 const route=tools.find(t=>t.id===id);
 if(id!=='home'&&!route)return;
 page=id;
 for(const t of tools)el('view-'+t.id).style.display=t.id===id?'block':'none';
 el('home').style.display=route?'none':'block';
 el('nav').style.display=route?'flex':'none';
 show('title',route?route.title:'');
 el('scroll').scrollTop=0;
 if(route&&route.open)route.open();
}
function buildMenu(){
 for(const t of tools){
  const row=document.createElement('div');row.className='tool';row.id='open-'+t.id;
  row.setAttribute('tabindex','0');row.setAttribute('role','button');row.setAttribute('aria-label',t.title);
  const icon=document.createElement('div');icon.className='icon';icon.textContent=t.symbol;
  const label=document.createElement('div');label.className='label';
  const name=document.createElement('div');name.className='name';name.textContent=t.title;
  const desc=document.createElement('div');desc.className='detail';desc.textContent=t.detail;
  label.appendChild(name);label.appendChild(desc);
  const next=document.createElement('div');next.className='next';next.textContent='›';
  row.appendChild(icon);row.appendChild(label);row.appendChild(next);
  row.addEventListener('click',()=>go(t.id));
  row.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go(t.id)}});
  el('menu').appendChild(row)
 }
 el('back').addEventListener('click',()=>go('home'));
 el('refresh').addEventListener('click',inspectNames);
 el('service').addEventListener('click',()=>go('assets'));
 go('home')
}
function serviceStatus(d){
 const paused=watch&&(!d||watch!==d.id);
 const state=busy?'处理中':paused?'已暂停':mode==='save'?'保存时导出':mode==='watch'?'自动更新':'未开启自动导出';
 show('state',state);
 el('lamp').style.backgroundColor=busy?'#58a6ff':paused?'#e8ac52':watch?'#43c58b':'#888888';
 show('activity',watch?(listenerName+(lastResult?' · '+lastResult:'')):lastResult||'');
 el('service').title='打开生成图像资源';
}
buildMenu();

function localPath(d){
 try{if(!d.cloudDocument)return (d.path||'').split(String.fromCharCode(92)).join('/')}catch(e){}
 return ''
}
function key(d){return 'v12:'+d.id+'|'+localPath(d)+'|'+d.name}
async function sibling(d){
 const path=localPath(d);
 if(!path||!path.includes('/'))return null;
 const native=path.startsWith('file:')?path.slice(5):path;
 const dir=native.slice(0,native.lastIndexOf('/'))||'/';
 try{
  const entry=await fs.getEntryWithUrl('file:'+dir);
  if(entry&&entry.isFolder)return entry
 }catch(e){}
 return null
}
function stamp(d){return d.id+'|'+d.activeHistoryState.id}
function stop(){dirty=false;listenerName='';watch=null;pending='';last='';mode='';queued=false}
function controls(){
 const d=active(),blocked=busy||reading,away=watch&&(!d||watch!==d.id);
 serviceStatus(d);
 el('watch').checked=mode==='watch';el('save').checked=mode==='save';
 el('watch').disabled=blocked||!d||!!(away&&mode!=='watch');
 el('save').disabled=blocked||!d||!saveAvailable||!!(away&&mode!=='save');
 el('run').disabled=blocked||!d||!!away;
 el('pick').disabled=blocked||!d||!!watch;
}
function pathLabel(d){
 const custom=dirs.has(key(d));
 show('folder',parent?(custom?parent.nativePath+'/':'同级 / ')+folderName(d):'未保存或无法定位，请选择目录');
 el('folder').title=parent?parent.nativePath+'/'+folderName(d):'';
 show('pick',custom?'恢复默认':parent?'更改':'选择')
}
async function sync(d){
 const k=d?key(d):'';
 if(shown!==k){
  shown=k;parent=null;show('count','');show('log','');
  show('status',watch?'自动导出已开启':'等待导出');
  if(d){
   parent=dirs.get(k)||await sibling(d);
   pathLabel(d)
  }else show('folder','请选择文档所在的文件夹');
 }
 show('doc',d?d.name:'请打开文档');
 if(page==='check')inspectNames();
 if(watch&&(!d||watch!==d.id))show('status','已暂停，切回原文档后继续');
 controls()
}
async function pick(d){
 const k=key(d);
 if(dirs.has(k)){dirs.delete(k);parent=await sibling(d);pathLabel(d);return true}
 const dir=await fs.getFolder();
 if(!dir||!active()||active().id!==d.id)return false;
 parent=dir;dirs.set(k,dir);pathLabel(d);
 return true
}
async function start(kind,automatic=false){
 if(busy||reading)return;
 const d=active();
 if(!d||watch&&d.id!==watch)return;
 const id=d.id;busy=true;controls();
 try{
  await sync(d);
  if(kind==='pick'||!parent){
   if(automatic){stop();show('status','输出路径已变化，请重新选择');return}
   if(!await pick(d)||kind==='pick'||!parent)return
  }
  if(kind==='watch'||kind==='save'){
   stop();watch=id;listenerName=d.name;lastResult='';mode=kind;last=stamp(d);
   if(kind==='save'){dirty=d.saved===false;show('status','下次保存时导出');show('log','');return}
  }
  show('status','正在导出…');show('log','');
  let errors=[],names=[];
  await core.executeAsModal(async ctx=>{
   if(!active()||active().id!==id||key(active())!==shown)throw Error('活动文档已变化');
   if(watch)last=stamp(d);
   const plan=rules.plan(d.layers,d.resolution);errors=plan.errors;
   let root;
   for(const job of plan.jobs)for(const a of job.assets){
    if(ctx.isCancelled)throw Error('已取消');
    if(a.skip)continue;
    if(!root)root=await child(parent,folderName(d));
    try{await render(d,job,a,root,ctx);if(!ctx.isCancelled)names.push(a.path)}
    catch(e){throw Error(a.path+' · '+e.message)}
   }
   if(ctx.isCancelled)throw Error('已取消');
  },{commandName:'乙羽图像资源'});
  lastResult=errors.length?errors.length+' 项异常':names.length+' 张 · '+new Date().toLocaleTimeString();
  if(!watch)lastResult=d.name+' · '+lastResult;
  if(errors.length)stop();
  show('count',names.length+' 张');
  show('status',errors.length?errors.length+' 项异常':names.length?'导出完成 · '+new Date().toLocaleTimeString():'未找到可导出的图层');
  show('log',errors.concat(names).join('\n')||'图层命名示例　logo.png, 200% logo@2x.png')
 }catch(e){stop();lastResult='导出失败 · '+e.message;show('status',e.message)}finally{busy=false;controls();if(page==='check')inspectNames()}
}
for(const id of ['pick','run'])el(id).addEventListener('click',()=>start(id));
for(const id of ['watch','save'])el(id).addEventListener('change',()=>{
 if(!el(id).checked){if(mode===id){lastResult='';stop();show('status','自动导出已关闭')}controls();return}
 start(id)
});
async function tick(){
 if(busy||polling)return;
 polling=true;let trigger=false;
 try{
  const d=active();
  if(watch&&!Array.from(app.documents).some(x=>x.id===watch)){stop();lastResult='监听文档已关闭'}
  if(watch&&d&&d.id===watch)listenerName=d.name;
  if(shown!==(d?key(d):'')){reading=true;await sync(d)}
  if(!watch||!d||d.id!==watch){pending='';return}
  if(mode==='save'){
   // Coalesce the save notification and a dirty-to-clean transition in the same tick.
   const clean=d.saved===true;
   trigger=queued||(dirty&&clean&&!!localPath(d)&&stamp(d)!==last);
   dirty=!clean;
   queued=false
  }
  else{
   const s=stamp(d);
   if(s===last)pending='';
   else if(s===pending){pending='';trigger=true}
   else pending=s
  }
 }catch(e){show('status','读取文档失败 · '+e.message)}
 finally{polling=false;reading=false;controls()}
 if(trigger)await start('run',true)
}
// One listener and one timer for the entire toolbox session, across all pages.
async function init(){
 try{
  await action.addNotificationListener(['save'],(event,desc)=>{
   if(mode==='save'&&!busy&&active()&&active().id===watch&&(!desc||!desc.documentID||desc.documentID===watch))queued=true
  });
  saveAvailable=true
 }catch(e){show('save','保存通知不可用')}
 await tick();setInterval(tick,1300)
}
init();
