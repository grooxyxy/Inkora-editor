'use strict';

const PageTiles=(()=>{
  const enabled=entry=>entry.h>4096||entry.w*entry.h>8000000;
  const bandHeight=width=>Math.min(1024,Math.floor(1048576/width));
  function canvas(width,height){
    const element=document.createElement('canvas');
    element.width=width;element.height=height;
    return element.getContext('2d',{willReadFrequently:true})
  }
  function surface(width,height,source){
    const size=bandHeight(width),bands=new Map(),dirty=new Set();
    let scratch;
    function each(top,bottom,visit){
      for(let start=Math.max(0,Math.floor(top/size)*size);start<Math.min(bottom,height);start+=size){
        visit(start,Math.min(size,height-start))
      }
    }
    function draw(context,top,rows,tiles=bands){
      const first=Math.max(0,top),last=Math.min(height,top+rows);
      if(last<=first)return;
      if(source)context.drawImage(source,0,first,width,last-first,0,first,width,last-first);
      each(first,last,(start,length)=>{
        const tile=tiles.get(start);
        if(!tile)return;
        context.clearRect(0,start,width,length);
        context.drawImage(tile,0,start)
      })
    }
    function paint(first,last,render){
      each(first,last,(start,length)=>{
        let tile=bands.get(start);
        if(!tile||!dirty.has(start)){
          const fresh=canvas(width,length);
          if(tile)fresh.drawImage(tile,0,0);
          else if(source)fresh.drawImage(source,0,start,width,length,0,0,width,length);
          tile=fresh.canvas;bands.set(start,tile);dirty.add(start)
        }
        const context=tile.getContext('2d');
        context.save();context.translate(0,-start);
        try{render(context,start)}finally{context.restore()}
      })
    }
    function getImageData(left,top,cols,rows){
      left=Math.trunc(left);top=Math.trunc(top);
      if(!scratch||scratch.canvas.width!==cols||scratch.canvas.height!==rows){
        if(scratch)scratch.canvas.width=1;
        scratch=canvas(cols,rows)
      }
      scratch.clearRect(0,0,cols,rows);
      scratch.save();scratch.translate(-left,-top);draw(scratch,top,rows);scratch.restore();
      const result=scratch.getImageData(0,0,cols,rows);
      if(cols*rows>1048576){scratch.canvas.width=1;scratch=null}
      return result
    }
    function putImageData(image,left,top,dx=0,dy=0,cols=image.width,rows=image.height){
      paint(top+dy,top+dy+rows,(context,start)=>context.putImageData(image,left,top-start,dx,dy,cols,rows))
    }
    function clearRect(){bands.clear();dirty.clear()}
    function capture(){
      const tiles=new Map(bands);
      return (context,offsetX,offsetY,top,length)=>{
        context.translate(-offsetX,-offsetY);draw(context,top,length,tiles)
      }
    }
    async function restore(patches,current){
      const next=new Map();
      for(const [key,patch] of Object.entries(patches||{})){
        const start=Number(key),length=Math.min(size,height-start);
        if(current?.[key]===patch&&bands.has(start)&&!dirty.has(start)){
          next.set(start,bands.get(start));continue
        }
        if(!Number.isInteger(start)||String(start)!==key||start<0||length<=0||start%size||!Number.isInteger(patch.x)||!Number.isInteger(patch.y)||
           patch.x<0||patch.y<0||!/^data:image\/png;base64,/.test(patch.src))throw Error('Potongan gambar tidak valid.');
        const image=await loadImage(patch.src);
        if(image.width+patch.x>width||image.height+patch.y>length)throw Error('Potongan gambar terlalu besar.');
        const context=canvas(width,length);
        context.drawImage(source,0,start,width,length,0,0,width,length);
        context.clearRect(patch.x,patch.y,image.width,image.height);context.drawImage(image,patch.x,patch.y);
        next.set(start,context.canvas)
      }
      clearRect();for(const [start,tile] of next)bands.set(start,tile)
    }
    function commit(previous){
      const patches={...previous};
      for(const start of dirty){
        const tile=bands.get(start),full=tile.getContext('2d'),original=canvas(width,tile.height);
        original.drawImage(source,0,start,width,tile.height,0,0,width,tile.height);
        const read=context=>new Uint32Array(context.getImageData(0,0,width,tile.height).data.buffer);
        const [left,top,right,bottom]=PixelOps.bounds(read(original),read(full),width);
        if(!right){delete patches[start];bands.delete(start)}
        else{
          original.canvas.width=right-left;original.canvas.height=bottom-top;
          original.drawImage(tile,-left,-top);
          patches[start]={x:left,y:top,src:original.canvas.toDataURL('image/png')}
        }
        original.canvas.width=1
      }
      dirty.clear();return Object.keys(patches).length?patches:undefined
    }
    return {canvas:{width,height},paint,draw,restore,commit,capture,getImageData,putImageData,clearRect,
      createImageData:(cols,rows)=>new ImageData(cols,rows),
      drawImage(image,left,top){paint(top,top+image.height,context=>context.drawImage(image,left,top))}}
  }
  function paintText(context,layers,top,rows){
    for(const layer of layers){
      if(!layer.visible||!layer.text)continue;
      const metrics=layout(layer,context);
      const span=Math.max(layer.w,...metrics.metrics.map(metric=>metric.width));
      const margin=(span+metrics.h*Warp.factor(layer)+layer.size+layer.strokeSize*2)*(layer.quad?4:1)+layer.blur*3+Math.abs(layer.offset);
      if(layer.y+margin>=top&&layer.y-margin<top+rows)paintLayer(context,layer)
    }
  }
  async function open(entry,image){
    const {w:width,h:height}=entry,background=surface(width,height,image),selection=surface(width,height);
    if(entry.tiles)await background.restore(entry.tiles);
    let viewport;
    function refresh(part){
      if(!viewport)return;
      const {top,rows}=viewport;
      function render(target,paint){
        const context=target.getContext('2d');
        context.clearRect(0,0,target.width,target.height);
        context.save();context.scale(target.width/width,target.height/rows);context.translate(0,-top);
        try{paint(context,top,rows)}finally{context.restore()}
      }
      if(!part||part==='base')render(base,background.draw);
      if(!part||part==='mask')render(mask,selection.draw);
      if(!part||part==='ink')render(ink,(context,first,count)=>paintText(context,entry.layers,first,count))
    }
    function positionWindow(){
      const first=Math.max(0,Math.min(height-1,Math.floor(-view.y/view.z)));
      const last=Math.min(height,Math.max(first+1,Math.ceil((stage.clientHeight-view.y)/view.z)));
      const stride=bandHeight(width);
      const top=Math.max(0,(Math.floor(first/stride)-1)*stride);
      const rows=Math.min(height,Math.ceil(last/stride)*stride+stride)-top;
      const scale=Math.min(1,Math.sqrt(3600000/(width*rows)),4096/rows,4096/width);
      if(viewport?.top===top&&viewport.rows===rows)return;
      viewport={top,rows};
      for(const element of [base,ink,mask]){
        element.width=Math.max(1,Math.round(width*scale));element.height=Math.max(1,Math.round(rows*scale));
        element.style.top=top/height*100+'%';element.style.height=rows/height*100+'%'
      }
      refresh()
    }
    function commit(){
      entry.tiles=background.commit(entry.tiles);
      const scale=84/width,small=canvas(84,Math.min(148,Math.round(height*scale)));
      small.scale(scale,scale);background.draw(small,0,Math.ceil(small.canvas.height/scale));
      entry.thumb=small.canvas.toDataURL('image/jpeg',.76);refresh('base')
    }
    function renderBand(format,top,rows,transfer=false){
      const context=transfer?new OffscreenCanvas(width,rows).getContext('2d',{willReadFrequently:true}):canvas(width,rows);
      context.translate(0,-top);
      if(format==='jpeg'){context.fillStyle='#fff';context.fillRect(0,top,width,rows)}
      if(format!=='text')background.draw(context,top,rows);
      if(format!=='bg')paintText(context,entry.layers,top,rows);
      return context.canvas
    }
    return {background,selection,positionWindow,refresh,commit,renderBand}
  }
  return {open,enabled,bandHeight,paintText}
})();
