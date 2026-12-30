'use strict';

const pngCrcTable=Uint32Array.from({length:256},(_,value)=>{
  for(let bit=0;bit<8;bit++)value=(value>>>1)^((value&1)?0xedb88320:0);
  return value
});

function pngChunk(type,data){
  const bytes=new Uint8Array(data.length+12),view=new DataView(bytes.buffer);
  view.setUint32(0,data.length);
  for(let index=0;index<4;index++)bytes[4+index]=type.charCodeAt(index);
  bytes.set(data,8);
  let crc=0xffffffff;
  for(let index=4;index<bytes.length-4;index++)crc=pngCrcTable[(crc^bytes[index])&255]^(crc>>>8);
  view.setUint32(bytes.length-4,crc^0xffffffff);
  return bytes
}

function paeth(left,up,corner){
  const horizontal=Math.abs(up-corner),vertical=Math.abs(left-corner);
  const diagonal=Math.abs(left+up-2*corner);
  if(horizontal<=vertical&&horizontal<=diagonal)return left;
  return vertical<=diagonal?up:corner
}

function residualCost(value){return Math.abs(((value+128)&255)-128)}

function scoreRow(row,previous,channels,candidates,scores,offset){
  const length=row.length;
  let same=0;
  while(same<length&&row[same]===previous[same])same++;
  if(same===length){
    scores.fill(1,offset,offset+5);scores[offset+2]=0;
    candidates.fill(0,(offset+2)*length,(offset+3)*length);
    return
  }
  let none=0,sub=0,above=0,average=0,diagonal=0;
  for(let index=0;index<length;index++){
    const value=row[index],left=index<channels?0:row[index-channels],up=previous[index];
    const corner=index<channels?0:previous[index-channels];
    const position=offset*length+index;
    candidates[position]=value;
    candidates[position+length]=value-left;
    candidates[position+2*length]=value-up;
    candidates[position+3*length]=value-((left+up)>>>1);
    candidates[position+4*length]=value-paeth(left,up,corner);
    none+=residualCost(value);
    sub+=residualCost(candidates[position+length]);
    above+=residualCost(candidates[position+2*length]);
    average+=residualCost(candidates[position+3*length]);
    diagonal+=residualCost(candidates[position+4*length])
  }
  scores.set([none,sub,above,average,diagonal],offset)
}

function selectRows(candidates,scores,length,extrema){
  const rows=scores.length/5;
  const minima=extrema?.(scores,scores.length,1,2,false);
  const output=new Uint8Array(rows*(length+1));
  for(let index=0;index<rows;index++){
    const offset=index*5,target=index*(length+1);
    const best=minima?minima[offset+2]:Math.min(...scores.subarray(offset,offset+5));
    const filter=scores.indexOf(best,offset)-offset;
    if(filter<0||filter>4)throw Error('Skor filter PNG tidak valid');
    output[target]=filter;
    const start=(offset+filter)*length;
    output.set(candidates.subarray(start,start+length),target+1)
  }
  return output
}

function pngChannels(context){
  const {width,height}=context.canvas;
  const batch=Math.max(1,Math.floor(65536/width));
  for(let top=0;top<height;top+=batch){
    const pixels=context.getImageData(0,top,width,Math.min(batch,height-top)).data;
    for(let index=3;index<pixels.length;index+=4)if(pixels[index]!==255)return 4
  }
  return 3
}

function filteredRows(context,channels,extrema){
  const {width,height}=context.canvas,length=width*channels;
  const capacity=Math.min(height,Math.max(1,Math.floor(262144/length)));
  const candidates=new Uint8Array(capacity*5*length),scores=new Float32Array(capacity*5);
  const previous=new Uint8Array(length),packed=new Uint8Array(length);
  let top=0;
  return new ReadableStream({
    async pull(controller){
      const rows=Math.min(capacity,height-top);
      const pixels=context.read?await context.read(top,rows):context.getImageData(0,top,width,rows).data;
      for(let index=0;index<rows;index++){
        const start=index*width*4;
        const row=channels===4?pixels.subarray(start,start+length):packed;
        if(channels===3){
          for(let source=start,target=0;target<length;source+=4){
            packed[target++]=pixels[source];packed[target++]=pixels[source+1];packed[target++]=pixels[source+2]
          }
        }
        scoreRow(row,previous,channels,candidates,scores,index*5);
        previous.set(row)
      }
      controller.enqueue(selectRows(candidates,scores.subarray(0,rows*5),length,extrema));
      top+=rows;
      if(top===height)controller.close()
    }
  })
}

async function encodePng(context,extrema,limit=Infinity){
  const {width,height}=context.canvas,channels=context.channels||pngChannels(context);
  const header=new Uint8Array(13),view=new DataView(header.buffer);
  view.setUint32(0,width);view.setUint32(4,height);
  header[8]=8;header[9]=channels===4?6:2;
  const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),pngChunk('IHDR',header)];
  const stream=filteredRows(context,channels,extrema).pipeThrough(new CompressionStream('deflate'));
  const reader=stream.getReader();
  let size=45;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.length+12;
    if(size>=limit){await reader.cancel();return null}
    parts.push(new Blob([pngChunk('IDAT',value)]))
  }
  parts.push(pngChunk('IEND',new Uint8Array()));
  return new Blob(parts,{type:'image/png'})
}

async function encodeBands({width,height,step,channels},request,extrema){
  let start=0,band;
  async function read(top,rows){
    const stride=width*4;
    let output,offset=0;
    while(rows>0){
      if(!band||top>=start+step){
        start=top;
        const length=Math.min(step,height-start);
        band=await request(start,length);
        if(band.length!==length*stride)throw Error('Ukuran potongan PNG tidak sesuai.')
      }
      const count=Math.min(rows,start+step-top),first=(top-start)*stride;
      const pixels=band.subarray(first,first+count*stride);
      if(!offset&&count===rows)return pixels;
      output??=new Uint8Array(rows*stride);
      output.set(pixels,offset);offset+=pixels.length;top+=count;rows-=count
    }
    return output
  }
  return encodePng({canvas:{width,height},channels,read},extrema)
}

async function renderPng(bitmap,extrema){
  const {width,height}=bitmap;
  const canvas=new OffscreenCanvas(width,height);
  try{
    const context=canvas.getContext('2d',{willReadFrequently:true});
    context.drawImage(bitmap,0,0);bitmap.close();
    const original=await canvas.convertToBlob({type:'image/png'});
    if(typeof CompressionStream==='undefined')return original;
    return await encodePng(context,extrema,original.size)||original
  }finally{
    canvas.width=canvas.height=1
  }
}

if(typeof module!=='undefined')module.exports={encodePng,encodeBands};
