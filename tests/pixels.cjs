'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const test=require('node:test');
const ops=require('../blood/pixels.js');
const read=file=>fs.readFileSync(file,'utf8');
const moduleBytes=fs.readFileSync('blood/inkora-pixels.wasm');
ops.attach(new WebAssembly.Instance(new WebAssembly.Module(moduleBytes)));

test('physical bounds of edits at opposite ends of a tile',()=>{
  const before=new Uint32Array(800*1024),after=before.slice();
  assert.equal(ops.bounds(before,after,800)[2],0);
  after[23]=255;after[800*1023+700]=0x80000000;
  assert.deepEqual([...ops.bounds(before,after,800)],[23,0,701,1024]);
  assert.equal(ops.active,true)
});

function project(engine,quad,warp,bend){
  let output;
  const document={createElement(){
    return {getContext:()=>({translate(){},scale(){},getImageData(left,top,width,height){
      return {data:Uint8ClampedArray.from({length:width*height*4},(_,index)=>(index*37+Math.floor(index/111))%256)}
    },createImageData:(width,height)=>({data:new Uint8ClampedArray(width*height*4)}),putImageData(image){output=image.data}})}
  }};
  const Warp=new Function('document','PixelOps','module',read('effects.js')+'\nreturn Warp')(document,engine);
  let position;
  Warp.draw({drawImage(target,...args){position=args}},{w:113,size:22,quad,warp,bend},63,()=>{});
  return {position,output}
}

test('perspective, curves and translucent edges match the reference renderer',()=>{
  let calls=0;
  const accelerated={warp(...args){const result=ops.warp(...args);assert.ok(result);calls++;return result}};
  for(const quad of [null,[[-.42,-.33],[.52,-.67],[.57,.52],[-.62,.37]]]){
    for(const warp of ['none','wave','arc','bulge','flag','rise','fan','pinch']){
      const reference=project(undefined,quad,warp,-69);
      assert.ok(reference.output.some(value=>value));
      const actual=project(accelerated,quad,warp,-69);
      assert.deepEqual(actual.position,reference.position,warp);
      assert.equal(Buffer.compare(Buffer.from(actual.output.buffer),Buffer.from(reference.output.buffer)),0,warp)
    }
  }
  assert.equal(calls,16)
});

test('balloon flood fill and worker masks preserve selection coordinates',async()=>{
  const width=320,height=5800,center=4620;
  const canvas={width,height},ctx={canvas,getImageData(left,top,cols,rows){
    const data=new Uint8ClampedArray(cols*rows*4);
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const horizontal=col+left,vertical=top+row-center;
      const light=((horizontal-160)/116)**2+(vertical/90)**2<1&&!(Math.abs(vertical)<16&&Math.abs(horizontal-160)<25);
      const offset=4*(row*cols+col);data.fill(light?255:33,offset,offset+3);data[offset+3]=255
    }
    return {data}
  }};
  const create=engine=>new Function('PixelOps','module',read('bubbles.js')+'\nreturn Balloons')(engine);
  const base=create(undefined),fast=create(ops),reference=base.find(ctx,160,center,32);
  assert.ok(reference);
  const messages=await fast.detect({width,height,center,seed:160,tol:32},(top,rows)=>ctx.getImageData(0,top,width,rows).data);
  const worker=messages.map(record=>fast.unpack(ctx,structuredClone(record))).find(item=>item.contains(160,center));
  for(const item of [fast.find(ctx,160,center),worker]){
    assert.ok(item);
    for(const field of ['kind','x','y','w','h','profile','outline'])assert.deepEqual(item[field],reference[field]);
    for(let row=center-120;row<center+120;row+=3)for(let col=0;col<width;col+=3){
      assert.equal(item.contains(col,row),reference.contains(col,row))
    }
  }
  assert.ok(ops.active)
});
