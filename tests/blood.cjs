'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {performance}=require('node:perf_hooks');
const cleaner=require('../cleaner.js');
const createBloodFilter=require('../blood/filter.js');
const read=file=>fs.readFileSync(file,'utf8');
const repair=new Function('module',read('cleaner.js')+'\n'+read('repair-ui.js')+'\nreturn computeRepair')();
const bytes=fs.readFileSync(process.argv[2]||'blood/inkora-core.wasm');
const instance=new WebAssembly.Instance(new WebAssembly.Module(bytes));
const expand=createBloodFilter(instance);

let cases=0;
for(const [width,height] of [[1,1],[1,19],[23,1],[37,29],[257,193]]){
  for(const radius of [0,2,6,18,32])for(const max of [false,true]){
    for(const ArrayType of [Uint8Array,Float32Array]){
      const src=ArrayType.from({length:width*height},(_,index)=>((index*1103+123)%997)/7);
      assert.deepEqual(expand(src,width,height,radius,max),cleaner.expand(src,width,height,radius,max));
      cases++;
    }
  }
}
assert.throws(()=>expand(new Uint8Array(3),2,2,1,true),RangeError);

function crop(width,height,mode,pattern){
  const pixels=new Uint8ClampedArray(width*height*4),alpha=new Uint8ClampedArray(pixels.length);
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
    const offset=4*(row*width+col);
    const inside=Math.abs(col-width/2)<width*.15&&Math.abs(row-height/2)<height*.095;
    const ink=inside&&((col%19<4&&row%21<17)||(row%21<3&&col%19<15));
    const value=pattern==='screen'?((col%11-5)**2+(row%11-5)**2<6?60:212):Math.floor(154+42*col/width+33*row/height);
    pixels.set(ink?[10,10,10,255]:[value,value-14,value+10,255],offset);
    if(mode==='all'?ink:inside)alpha[offset+3]=255;
  }
  return {pixels,alpha,w:width,h:height,width:1122,options:{repairMode:mode,method:'auto',spread:2,threshold:42,seal:6}};
}

function benchmark(label,prepare,implementations){
  const timings=[[],[]];
  for(let round=-4;round<11;round++){
    const outputs=[];
    for(const side of round%2?[1,0]:[0,1]){
      const input=prepare();
      const start=performance.now();
      outputs[side]=implementations[side](input);
      const elapsed=performance.now()-start;
      if(round>=0)timings[side].push(elapsed);
    }
    assert.deepEqual(outputs[1],outputs[0],label);
  }
  const [js,wasm]=timings.map(samples=>samples.sort((left,right)=>left-right)[5]);
  console.log(`| ${label} | ${js.toFixed(2)} | ${wasm.toFixed(2)} |`);
}

console.log(`## Inkora · ${cases} uji filter cocok · WASM ${bytes.length} byte\n`);
console.log('Median 11 putaran di runner, termasuk salin buffer, tanpa waktu muat modul.\n');
console.log('| Operasi | JS (ms) | JS + WASM (ms) |\n|---|---:|---:|');
const mask=Uint8Array.from({length:640*512},(_,index)=>Number(index%640%41<2&&Math.floor(index/640)%13<7));
benchmark('Ekspansi 640×512',()=>mask,[cleaner.expand,expand].map(filter=>input=>filter(input,640,512,2,true)));
for(const [width,height,mode,pattern] of [[320,272,'all','gradient'],[640,512,'all','gradient'],[640,512,'dark','gradient'],[320,272,'all','screen']]){
  const sample=crop(width,height,mode,pattern);
  let calls=0;
  const tracked=(...args)=>{calls++;return expand(...args)};
  assert(repair({...sample,pixels:sample.pixels.slice()}).n>0);
  benchmark(`${mode} ${width}×${height} ${pattern}`,()=>({...sample,pixels:sample.pixels.slice()}),[repair,input=>repair(input,tracked)]);
  assert(calls>0,'Smart Repair tidak memanggil WASM');
}
