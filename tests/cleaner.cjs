const C=require(process.cwd()+'/cleaner.js'),assert=require('assert').strict
const W=280,H=210,n=W*H
function pixels(fn){
 let d=new Uint8ClampedArray(n*4)
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   let v=fn(i,j);d.set(Array.isArray(v)?v:[v,v,v,255],4*(j*W+i))
 }
 return {canvas:{width:W,height:H},getImageData(){return{data:d.slice()}},putImageData(image){d.set(image.data)},pixel(x,y){return d[4*(y*W+x)]}}
}
function dist(x,y){return Math.hypot((x-140)/98,(y-105)/75)}
for(let [paper,ink] of [[255,0],[217,30],[18,255]]){
  let p=pixels((x,y)=>dist(x,y)>1.05?100:dist(x,y)>1?ink:Math.abs(Math.hypot(x-140,y-105)-6)<2?ink:paper)
  const found=C.bubble(p,140,105); assert(found);assert(Math.abs(found.x-140)<1);assert(Math.abs(found.y-105)<1)
  assert.equal(p.pixel(146,105),ink);found.apply();assert.equal(p.pixel(146,105),paper)
  assert.equal(p.pixel(240,105),ink);assert.equal(p.pixel(255,105),100)
  console.log('OK bubble centre + enclosed O',paper,ink,found.pixels)
}
assert.equal(C.bubble(pixels(()=>255),40,80),null)
assert.equal(C.bubble(pixels((x,y)=>dist(x,y)>1&&dist(x,y)<1.05&&x>58?0:255),140,105),null)
console.log('OK open area rejected')
for(const mode of ['all','dark','light']){
 const ink=mode==='light'?255:0
 const p=pixels((x,y)=>x>=130&&x<136&&y>=90&&y<=115?ink:80+Math.floor(x/3)+Math.floor(y/4))
 const m=pixels((x,y)=>[128,0,0,(mode==='all'?x>=130&&x<136&&y>=90&&y<=115:x>100&&x<170&&y>70&&y<130)?255:0])
 let count=C.repair(p,m,{x:0,y:0,w:W,h:H},mode,25,1)
 assert(count>0);assert(Math.abs(p.pixel(134,103)-149)<6)
 assert.equal(p.pixel(90,110),137)
 console.log('OK',mode,count,p.pixel(134,103))
}
