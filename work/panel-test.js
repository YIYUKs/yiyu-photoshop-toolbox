const vm=require('vm'),fs=require('fs'),assert=require('node:assert/strict');
const widgets={},on={},files=[];
function makeWidget(id){
 return {id,style:{},children:[],setAttribute(){},appendChild(child){this.children.push(child);if(child.id)widgets[child.id]=child},
 addEventListener(type,cb){if(type!=='keydown')on[this.id]=cb}}
}
const document={createElement(){return makeWidget('')},getElementById(id){return widgets[id]||(widgets[id]=makeWidget(id))}};
const dir={isFolder:true,nativePath:'/test',getEntries:async()=>[],createFolder:async()=>dir,createFile:async name=>name};
const src={name:'example.psd',id:5,path:'/test/example.psd',activeHistoryState:{id:12},duplicate:async()=>{throw Error('unexpected window')},layers:[{name:'logo.png'}],selection:{deselect(){}},width:48,height:48,createLayer(){},mergeVisibleLayers(){},trim(){},saveAs:{png(file){files.push(file)}},closeWithoutSaving(){throw Error('source close')}};
let tick,save,timers=0,listeners=0;
const app={documents:[src],activeDocument:src};
const photoshop={app,action:{batchPlay:async()=>[{}],async addNotificationListener(e,cb){listeners++;save=cb}},constants:{TrimType:{},DocumentMode:{},BitsPerChannelType:{}},core:{executeAsModal:fn=>fn({hostControl:{suspendHistory:async()=>17,resumeHistory:async(id,commit)=>{assert.equal(id,17);assert.equal(commit,false)}}})}};
const uxp={storage:{localFileSystem:{getEntryWithUrl:async url=>{assert.equal(url,"file:/test");return dir},getFolder:async()=>{throw Error("unexpected picker")},createPersistentToken:async()=>1}}};
const req=name=>name==='photoshop'?photoshop:name==='uxp'?uxp:require('./panel/rules');
vm.runInNewContext(fs.readFileSync(__dirname+'/panel/main.js','utf8'),{require:req,document,localStorage:{getItem(){},setItem(){}},setInterval:fn=>{timers++;tick=fn}});
setImmediate(async()=>{
 assert.equal(widgets.home.style.display,'block');
 on['open-assets']();
 await on.run();assert.deepEqual(files,['logo.png']);
 widgets.watch.checked=true;on.watch();await new Promise(setImmediate);
 assert.equal(files.length,2);on.back();src.activeHistoryState.id++;await tick();await tick();assert.equal(files.length,3);
 on['open-assets']();widgets.save.checked=true;on.save();await new Promise(setImmediate);
 assert(!widgets.watch.checked);
 for(let i=0;i<15;i++){on.back();on['open-assets']()}
 on.back();on['open-check']();assert.equal(widgets.results.textContent,'logo.png');
 assert.equal(listeners,1);assert.equal(timers,1);
 save('save',{documentID:99});await tick();assert.equal(files.length,3);
 save('save',{documentID:5});await tick();assert.equal(files.length,4);
 assert.equal(widgets['view-check'].style.display,'block');
 assert.equal(widgets.state.textContent,'保存时导出');
 on.back();save('save',{documentID:5});await tick();assert.equal(files.length,5);
 on.service();assert.equal(widgets.save.checked,true);
 widgets.save.checked=false;on.save();save('save',{documentID:5});await tick();assert.equal(files.length,5);
 console.log('panel mock passed');await assertFrame()
})
const assertFrame=async()=>{
 const context={require:req,document,localStorage:{},setInterval:()=>{}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/panel/main.js','utf8')+'\nthis.measure=maskBounds',context);
 const doc={width:746,height:744,selection:{bounds:{left:0,top:0,right:746,bottom:744},deselect(){}}};
 let meta={hasUserMask:true,userMaskEnabled:true};
 photoshop.action.batchPlay=async cmds=>cmds.length===1?[meta]:[{},{}];
 assert.deepEqual(JSON.parse(JSON.stringify(await context.measure(doc,{id:1}))),doc.selection.bounds);
 meta.userMaskEnabled=false;assert.equal(await context.measure(doc,{id:1}),null);
 meta.userMaskEnabled=true;doc.selection.bounds={left:32,top:41,right:810,bottom:710};
 assert.deepEqual(JSON.parse(JSON.stringify(await context.measure(doc,{id:1}))),{left:32,top:41,right:746,bottom:710});
 photoshop.action.batchPlay=async()=>[{}];console.log('mask mock passed')
};
