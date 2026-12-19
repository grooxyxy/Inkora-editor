/* Local raster operations. Pixel coordinates are always in source resolution. */
const Cleaner = (() => {
  // Flood the dominant paper colour. A second exterior flood separates enclosed
  // ink islands from the outline, its shadows and the art outside the bubble.
  function bubble(ctx, px, py, tolerance=34) {
    const W=ctx.canvas.width,H=ctx.canvas.height;
    const r=Math.min(1250,Math.max(480,Math.round(W*.76)));
    const x=Math.max(0,Math.floor(px-r)), y=Math.max(0,Math.floor(py-r));
    const w=Math.min(W-x,2*r),h=Math.min(H-y,2*r),n=w*h;
    const image=ctx.getImageData(x,y,w,h), d=image.data;
    const a=Math.round(px-x), b=Math.round(py-y);
    const bins=new Map(), radius=Math.min(36,Math.max(10,Math.floor(W/47)));
    for(let j=Math.max(0,b-radius);j<=Math.min(h-1,b+radius);j++)
    for(let i=Math.max(0,a-radius);i<=Math.min(w-1,a+radius);i++){
      const p=j*w+i,k=p*4;
      if(d[k+3]<155) continue;
      const key=(d[k]>>4)*256+(d[k+1]>>4)*16+(d[k+2]>>4);
      let t=bins.get(key);if(!t){t={score:0,dist:Infinity,far:-1};bins.set(key,t)}
      let dist=(i-a)**2+(j-b)**2;
      t.score+=1/(1+dist/(radius*radius));
      if(dist<t.dist){t.dist=dist;t.p=p}
      if(dist>t.far){t.far=dist;t.outer=p}
    }
    const colors=[...bins.values()].sort((a,b)=>b.score-a.score);
    const state=new Uint8Array(n), queue=new Int32Array(n);
    // Letter counters (e.g. O) can be the closest white island. Test a
    // second point in the same colour bin before moving to another colour.
    for(const col of colors.slice(0,4).flatMap(t=>t.p===t.outer?[t]:[t,{p:t.outer}])){
      const seed=col.p,k=seed*4,red=d[k],gr=d[k+1],bl=d[k+2];
      state.fill(0);let head=0,tail=0,L=w,R=0,T=h,B=0,leak=false;
      function visit(p){
        if(state[p])return;
        const off=p*4;state[p]=2;
        if(d[off+3]>150&&Math.max(Math.abs(d[off]-red),Math.abs(d[off+1]-gr),Math.abs(d[off+2]-bl))<=tolerance){
          state[p]=1;queue[tail++]=p;
        }
      }
      visit(seed);
      while(head<tail){
        const p=queue[head++],i=p%w,j=Math.floor(p/w);
        if(i<1||j<1||i>=w-1||j>=h-1){leak=true;break}
        L=Math.min(L,i);R=Math.max(R,i);T=Math.min(T,j);B=Math.max(B,j);
        visit(p-1);visit(p+1);visit(p-w);visit(p+w)
      }
      if(leak||R-L<21||B-T<18||tail<350||tail<.23*(R-L)*(B-T)||tail>2500000)continue;
      const fill=tail;head=tail=0;
      function exterior(p){if(state[p]!==1&&state[p]!==3){state[p]=3;queue[tail++]=p}}
      for(let i=L-1;i<=R+1;i++){exterior((T-1)*w+i);exterior((B+1)*w+i)}
      for(let j=T;j<=B;j++){exterior(j*w+L-1);exterior(j*w+R+1)}
      while(head<tail){
        const p=queue[head++],i=p%w,j=Math.floor(p/w);
        if(i>L-1)exterior(p-1);if(i<R+1)exterior(p+1);
        if(j>T-1)exterior(p-w);if(j<B+1)exterior(p+w);
      }
      if(a<0||b<0||a>=w||b>=h||state[b*w+a]===3)continue;
      let cx=0,cy=0,count=0,sw=0,sh=0,holes=[];
      let rows=new Int32Array(h),cols=new Int32Array(w);
      for(let j=T;j<=B;j++)for(let i=L;i<=R;i++){
        const p=j*w+i;
        if(state[p]===3)continue;
        cx+=i;cy+=j;count++;sw=Math.max(sw,++rows[j]);sh=Math.max(sh,++cols[i]);
        if(state[p]!==1)holes.push(p)
      }
      if(fill<count*.42||count<.34*(R-L)*(B-T)||count>W*H*.85)continue;
      cx/=count;cy/=count;
      // Use the central rows and columns for the optical centre. This trims
      // the influence of a long narrow tail without cutting it off.
      let tx=0,ty=0,nx=0,ny=0;
      for(let j=T;j<=B;j++)if(rows[j]>=sw*.68){ty+=j;ny++}
      for(let i=L;i<=R;i++)if(cols[i]>=sh*.68){tx+=i;nx++}
      if(nx>sw*.33&&ny>sh*.33){cx=tx/nx;cy=ty/ny}
      if(Math.abs(cx-a)>sw*.63||Math.abs(cy-b)>sh*.63)continue;
      // Slightly extend into the anti-aliased fringe, never outside the fill.
      for(const p of holes){
        for(const q of [p,p-1,p+1,p-w,p+w,p-w-1,p-w+1,p+w-1,p+w+1]){
          if(state[q]===3)continue;
          const o=q*4;d[o]=red;d[o+1]=gr;d[o+2]=bl;d[o+3]=d[k+3]
        }
      }
      return {x:cx+x,y:cy+y,w:sw,h:sh,color:[red,gr,bl],pixels:holes.length,
        contains:(u,v)=>{let i=Math.round(u-x),j=Math.round(v-y);return i>=L&&i<=R&&j>=T&&j<=B&&state[j*w+i]!==3},
        apply(){ctx.putImageData(image,x,y,L,T,R-L+1,B-T+1)}
      }
    }
    return null
  }

  // Sliding-window max/min separable morphology, O(w*h), independent of radius.
  function extrema(src,w,h,r,max){
    let out=new Float32Array(w*h),tmp=new Float32Array(w*h),q=new Int32Array(Math.max(w,h));
    function pass(from,to,a,b,step,stride){
      for(let j=0;j<b;j++){
        const s=j*stride;let head=0,tail=0,t=0;
        for(let i=0;i<a;i++){
          while(t<Math.min(a,i+r+1)){
            const val=from[s+t*step];
            while(tail>head&&(max?from[s+q[tail-1]*step]<=val:from[s+q[tail-1]*step]>=val))tail--;
            q[tail++]=t++
          }
          while(q[head]<i-r)head++;
          to[s+i*step]=from[s+q[head]*step]
        }
      }
    }
    pass(src,tmp,w,h,1,w);pass(tmp,out,h,w,w,1);return out
  }
  function repair(ctx,mask,rect,mode,threshold,spread){
    let {x,y,w,h}=rect;
    if(w<=0||h<=0)return 0;
    const im=ctx.getImageData(x,y,w,h),d=im.data,m=mask.getImageData(x,y,w,h).data;
    const n=w*h,body=new Uint8Array(n),marked=new Uint8Array(n);
    let light=new Float32Array(n);
    for(let i=0;i<n;i++){
      const k=i*4;body[i]=m[k+3]>60?1:0;
      light[i]=.299*d[k]+.587*d[k+1]+.114*d[k+2]
    }
    if(mode==='all')marked.set(body);
    else{
      const s=Math.max(4,Math.min(32,Math.round(ctx.canvas.width/100)));
      const dark=mode==='dark';
      let closed=extrema(extrema(light,w,h,s,dark),w,h,s,!dark);
      for(let i=0;i<n;i++)if(body[i]&&(dark?closed[i]-light[i]:light[i]-closed[i])>threshold)marked[i]=1
    }
    const todo=spread?extrema(marked,w,h,spread,true):marked;
    let count=0;
    const q=new Int32Array(n),dist=new Uint16Array(n);
    const offsets=[-w-1,-w,-w+1,-1,1,w-1,w,w+1];
    function around(p,cb){
      let X=p%w;
      for(let t=0;t<8;t++){
        let i=p+offsets[t];
        if(i>=0&&i<n&&Math.abs(i%w-X)<=1)cb(i,t)
      }
    }
    let head=0,tail=0;
    for(let i=0;i<n;i++)if(todo[i]){dist[i]=65535;count++}
    if(count===0||count===n)return 0;
    for(let i=0;i<n;i++)if(todo[i]){
      let edge=false;
      around(i,j=>{if(!todo[j])edge=true});
      if(edge){dist[i]=1;q[tail++]=i}
    }
    // March from the boundary toward the interior. Estimate colours with
    // a weighted disk of known neighbours, then relax the inner seams.
    const buf=new Float32Array(d);
    while(head<tail){
      const p=q[head++],z=dist[p],cx=p%w,cy=Math.floor(p/w);
      let a=0,b=0,c=0,e=0,sum=0;
      for(let j=Math.max(0,cy-3);j<=Math.min(h-1,cy+3);j++)
      for(let i=Math.max(0,cx-3);i<=Math.min(w-1,cx+3);i++){
        const t=j*w+i;
        if(dist[t]>=z)continue;
        let wt=(z-dist[t]+1)/((i-cx)**2+(j-cy)**2),u=t*4;
        a+=buf[u]*wt;b+=buf[u+1]*wt;c+=buf[u+2]*wt;e+=buf[u+3]*wt;sum+=wt
      }
      let k=p*4;
      if(sum){buf[k]=a/sum;buf[k+1]=b/sum;buf[k+2]=c/sum;buf[k+3]=e/sum}
      around(p,i=>{if(dist[i]===65535){dist[i]=z+1;q[tail++]=i}})
    }
    for(let iter=0;iter<8;iter++)for(let j=0;j<tail;j++){
      const p=q[iter%2?tail-1-j:j];
      if(p<w||p>=n-w||p%w===0||p%w===w-1)continue;
      for(let s=p*4;s<p*4+3;s++)buf[s]=.25*(buf[s-4]+buf[s+4]+buf[s-4*w]+buf[s+4*w])
    }
    for(let t=0;t<tail;t++)for(let i=q[t]*4;i<q[t]*4+4;i++)d[i]=buf[i];
    ctx.putImageData(im,x,y);
    return count
  }
  return {bubble,repair}
})();
if(typeof module!=='undefined')module.exports=Cleaner;
