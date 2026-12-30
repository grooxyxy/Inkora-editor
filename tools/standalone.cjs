'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(file,'utf8');
const embed=(file,type)=>`data:${type};base64,${fs.readFileSync(file).toString('base64')}`;
const output=process.argv[2]||'dist/Inkora-V6.html';
const styles=read('inkora.css').replace(/fonts\/[\w-]+\.ttf/g,file=>embed(file,'font/ttf'));
const pixels=embed('blood/inkora-pixels.wasm','application/wasm');
const worker=read('blood/worker.js')
  .replace(/importScripts\(([^)]+)\);/,(_,files)=>files.split(',').map(file=>read(path.join('blood',file.trim().slice(1,-1)))).join('\n'))
  .replace('inkora-core.wasm',embed('blood/inkora-core.wasm','application/wasm'))
  .replace('inkora-pixels.wasm',pixels);
const licenses=['fonts','assets'].flatMap(folder=>fs.readdirSync(folder).filter(file=>file.endsWith('.txt'))
  .map(file=>read(path.join(folder,file)))).join('\n');
const html=read('index.html')
  .replace(/<link rel="preload"[^>]+>\n/,'')
  .replace('<link rel="stylesheet" href="inkora.css">',()=>`<style>${styles}</style>`)
  .replaceAll('assets/inkora.svg',embed('assets/inkora.svg','image/svg+xml'))
  .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>`<script>${read(file)}</script>`)
  .replace('inkora-pixels.wasm',pixels)
  .replace('assets/senja.png',embed('assets/senja.png','image/png'))
  .replace('</body>',()=>`<script type="text/plain" id="bloodWorkerSource">${worker}</script>
<script type="text/plain" id="licenses">${licenses}</script>\n</body>`);
if(html.includes('importScripts(')||html.split('data:application/wasm;base64,').length!==4)throw Error('Worker Blood tidak lengkap');
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,html);
console.log(output,Buffer.byteLength(html),'byte');
