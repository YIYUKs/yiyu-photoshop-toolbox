#target photoshop
(function(){
 var files=__PAYLOAD__,previous=__OLD__;
 var host=new Folder(app.path.fsName+"/Plug-ins");
 var name="YiyuLayerAssets",dest=new Folder(host.fsName+"/"+name);
 function bytes(hex){
  var out="";for(var i=0;i<hex.length;i+=2)out+=String.fromCharCode(parseInt(hex.substr(i,2),16));return out
 }
 function verify(dir){
  for(var k in files)if(files.hasOwnProperty(k)){
   var f=new File(dir.fsName+"/"+k);f.encoding="BINARY";
   if(!f.exists||!f.open("r"))return false;
   f.encoding="BINARY";var s=f.read();f.close();if(s!==bytes(files[k]))return false
  }
  return true
 }
 function quote(s){return "'"+s.replace(/'/g,"'\\''")+"'"}
 function apple(s){return '"'+s.replace(/\\/g,"\\\\").replace(/"/g,'\\"')+'"'}
 function done(){alert("面板文件已就位。请保存工作，完全退出并重新打开 Photoshop。\n\n从「增效工具 → 乙羽工具箱」打开，拖动面板标签到右侧图标栏，看到蓝线后松开。\n在首页选择「生成图像资源」。")}
 try{
  if(parseInt(app.version,10)<25)throw Error("此面板需要 Photoshop 25.0 或更高版本。");
  if(!host.exists)throw Error("找不到 Plug-ins 文件夹。请改用 CCX 安装。");
  var update=dest.exists;
  if(update&&verify(dest)){done();return}
  if(update){
   var next=files;files=previous;var recognized=verify(dest);files=next;
   if(!recognized){host.execute();throw Error("本机版本与 1.3 不一致，已保留原文件。请先移出 YiyuLayerAssets 再安装。")}
  }
  if(!confirm((update?"更新到":"安装")+"「乙羽工具箱」1.4？\n\n"+dest.fsName+"\n\n为自动导出到 PSD 旁，面板需本地文件完整访问权限。不会联网。"))return;
  var stage=new Folder(Folder.temp.fsName+"/YiyuPanel-"+new Date().getTime());
  var dir=new Folder(stage.fsName+"/"+name);
  if(!stage.create()||!dir.create()||!new Folder(dir.fsName+"/icons").create())throw Error("临时文件夹创建失败");
  for(var k in files)if(files.hasOwnProperty(k)){
   var f=new File(dir.fsName+"/"+k);f.encoding="BINARY";
   if(!f.open("w"))throw Error("无法写入 "+k);
   f.write(bytes(files[k]));f.close()
  }
  if(!verify(dir))throw Error("文件校验失败。请使用 CCX 安装。");
  if(update){
   function copySet(source,target,map){
    for(var item in map)if(map.hasOwnProperty(item)&&previous[item]!==next[item]){
     var from=new File(source.fsName+"/"+item),to=new File(target.fsName+"/"+item);
     if(from.alias||to.alias||!from.copy(to.fsName))return false
    }
    return true
   }
   var backup=new Folder(stage.fsName+"/backup");
   if(!backup.create()||!copySet(dest,backup,previous))throw Error("备份失败，未更新。");
   if(copySet(dir,dest,files)&&verify(dest)){done();return}
   copySet(backup,dest,previous);
   stage.execute();host.execute();throw Error("无法直接更新。请把新 YiyuLayerAssets 文件夹拖入 Plug-ins，选替换，然后重启 PS。")
  }
  if(Folder.fs==="Macintosh"&&!dest.exists){
   var cmd="tell application \"Finder\" to duplicate (POSIX file "+apple(dir.fsName)+" as alias) to (POSIX file "+apple(host.fsName)+" as alias)";
   try{app.system("/usr/bin/osascript -e "+quote(cmd))}catch(e){}
  }
  if(verify(dest)){done();return}
  stage.execute();host.execute();alert("未完成自动复制。请把 YiyuLayerAssets 文件夹拖进 Plug-ins，授权后重启 Photoshop，从「增效工具」打开乙羽工具箱。")
 }catch(e){alert(e.message)}
})();
