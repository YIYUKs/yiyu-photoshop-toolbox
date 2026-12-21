const assert=require('node:assert/strict'),r=require('./panel/rules.js');
const parse=name=>r.plan([{name}],100);
for(const [name,path,w,h] of [
 ['中文.png','中文.png',40,20],['200% icons/logo.png32','icons/logo.png',80,40],['thumb/50% 小.png','thumb/小.png',20,10],
 ['300 x 200 foo.jpg90%','foo.jpg',300,200],['?x60 a.gif','a.gif',120,60],['4in x 2.54cm x.png','x.png',400,100],['100x? a.jpg10','a.jpg',100,50]]){
 const a=parse(name).jobs[0].assets[0];assert.equal(a.path,path);assert.deepEqual(r.dims(a,40,20),[w,h])
}
for(const n of ['../x.png','a//x.png','/x.jpg','x.jpg120%','0% x.png','x.png3','?x? x.png','x.webp','a/../x.png'])assert(parse(n).errors.length,n);
assert(parse('a.png,A.PNG').jobs[0].assets[0].skip);
assert.equal(parse('a.png+b.gif，c.jpg5').jobs[0].assets[2].quality,50);
assert.equal(parse('普通图层').jobs.length,0);
assert.equal(r.plan([{name:'g',layers:[{name:'a.png'}]}],72).jobs[0].indices.join('.'),'0.0');
console.log('20 checks passed')
