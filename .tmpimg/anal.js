const {readPNG,bbox}=require('./png.js');
function quant(v){ return v; }
for(const p of process.argv.slice(2)){
  const img=readPNG(p);
  const cnt=new Map();
  for(let y=0;y<img.h;y++)for(let x=0;x<img.w;x++){
    const i=(y*img.w+x)*img.ch;
    const k=img.px[i]+','+img.px[i+1]+','+img.px[i+2];
    cnt.set(k,(cnt.get(k)||0)+1);
  }
  const top=[...cnt.entries()].sort((a,b)=>b[1]-a[1]).slice(0,14);
  console.log('===',p.split('/').pop(),img.w+'x'+img.h);
  for(const [k,n] of top){
    const [r,g,b]=k.split(',').map(Number);
    const bb=bbox(img,(R,G,B)=>R===r&&G===g&&B===b);
    console.log('  #'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('')+' n='+n+' bbox='+JSON.stringify(bb));
  }
}
