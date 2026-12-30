'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const test=require('node:test');
const {inflateSync}=require('node:zlib');
const {encodePng,encodeBands}=require('../blood/png.js');
const createBloodFilter=require('../blood/filter.js');
const wasm=fs.readFileSync('blood/inkora-core.wasm');
const filter=createBloodFilter(new WebAssembly.Instance(new WebAssembly.Module(wasm)));

function readPng(bytes,width,height,channels){
  assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  assert.equal(bytes.readUInt32BE(16),width);
  assert.equal(bytes.readUInt32BE(20),height);
  assert.equal(bytes[24],8);
  assert.equal(bytes[25],channels===3?2:6);
  const chunks=[];
  for(let offset=8;offset<bytes.length;){
    const length=bytes.readUInt32BE(offset),end=offset+8+length;
    const type=bytes.toString('ascii',offset+4,offset+8);
    let crc=-1;
    for(const value of bytes.subarray(offset+4,end)){
      crc^=value;
      for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
    }
    assert.equal(bytes.readUInt32BE(end),(~crc)>>>0);
    if(type==='IDAT')chunks.push(bytes.subarray(offset+8,end));
    offset=end+4
  }
  assert.equal(bytes.toString('ascii',-8+bytes.length,bytes.length-4),'IEND');
  const packed=inflateSync(Buffer.concat(chunks));
  const stride=width*channels,output=new Uint8Array(height*stride);
  assert.equal(packed.length,height*(1+stride));
  let cursor=0;
  for(let row=0;row<height;row++){
    const kind=packed[cursor++];
    assert.ok(kind<=4);
    for(let column=0;column<stride;column++){
      const index=row*stride+column;
      const left=column>=channels?output[index-channels]:0;
      const up=row?output[index-stride]:0;
      const corner=row&&column>=channels?output[index-stride-channels]:0;
      const prediction=left+up-corner;
      const distance=value=>Math.abs(value-prediction);
      let nearest=left;
      if(distance(up)<distance(nearest))nearest=up;
      if(distance(corner)<distance(nearest))nearest=corner;
      output[index]=packed[cursor++]+[0,left,up,Math.floor((left+up)/2),nearest][kind]
    }
  }
  return output
}

for(const [width,height,alpha] of [[1,1,false],[43,19,true],[1024,201,false],[513,257,true],[32767,2,false]]){
  test(`PNG ${width}×${height}, alpha=${alpha}`,async()=>{
    const pixels=new Uint8ClampedArray(width*height*4);
    for(let index=0;index<width*height;index++){
      const row=Math.floor(index/width),column=index%width;
      pixels[index*4]=column%256;
      pixels[index*4+1]=(row*37)%256;
      pixels[index*4+2]=(row*column*7)%256;
      pixels[index*4+3]=255
    }
    if(height>2)pixels.copyWithin(4*width,0,4*width);
    if(alpha){pixels[pixels.length-1]=67;pixels[pixels.length-5]=0}
    const context={canvas:{width,height},getImageData(left,top,cols,rows){
      assert.equal(left,0);assert.equal(cols,width);
      return {data:pixels.slice(top*width*4,(top+rows)*width*4)}
    }};
    let calls=0;
    const output=await encodePng(context,(...args)=>{calls++;return filter(...args)});
    assert.ok(calls>0);
    const bytes=Buffer.from(await output.arrayBuffer());
    const expected=alpha?pixels:pixels.filter((value,index)=>index%4!==3);
    assert.deepEqual(readPng(bytes,width,height,alpha?4:3),new Uint8Array(expected));
    const fallback=await encodePng(context);
    assert.deepEqual(Buffer.from(await fallback.arrayBuffer()),bytes);
    assert.equal(await encodePng(context,filter,output.size),null)
  })
}

for(const channels of [3,4])test(`PNG strip boundaries, ${channels} channels`,async()=>{
  const width=43,height=16385,step=1024;
  const pixels=Uint8ClampedArray.from({length:width*height*4},(_,index)=>index%4===3&&channels===3?255:(index*13+Math.floor(index/width))%256);
  let consumed=0;
  const output=await encodeBands({width,height,channels,step},async(top,rows)=>{
    assert.equal(top,consumed);assert.ok(rows<=step);consumed+=rows;
    return pixels.subarray(top*width*4,consumed*width*4)
  },filter);
  assert.equal(consumed,height);
  const raw=readPng(Buffer.from(await output.arrayBuffer()),width,height,channels);
  assert.deepEqual(raw,new Uint8Array(channels===3?pixels.filter((value,index)=>index%4!==3):pixels))
});
