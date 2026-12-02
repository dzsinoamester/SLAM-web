const fs=require('fs'), zlib=require('zlib');
function readPNG(p){
  const b=fs.readFileSync(p); let off=8, w=0,h=0,bd=0,ct=0, idat=[];
  while(off<b.length){
    const len=b.readUInt32BE(off), type=b.toString('ascii',off+4,off+8);
    const data=b.slice(off+8,off+8+len);
    if(type==='IHDR'){ w=data.readUInt32BE(0); h=data.readUInt32BE(4); bd=data[8]; ct=data[9]; }
    else if(type==='IDAT') idat.push(data);
    else if(type==='IEND') break;
    off+=12+len;
  }
  const raw=zlib.inflateSync(Buffer.concat(idat));
  const ch = ct===6?4: ct===2?3: ct===0?1: ct===4?2:0;
  if(!ch||bd!==8) throw new Error('unsupported '+ct+'/'+bd);
  const stride=w*ch, px=Buffer.alloc(h*stride);
  let pos=0;
  for(let y=0;y<h;y++){
    const f=raw[pos++]; const line=raw.slice(pos,pos+stride); pos+=stride;
    const cur=px.slice(y*stride,(y+1)*stride);
    const prev = y? px.slice((y-1)*stride,y*stride): Buffer.alloc(stride);
    for(let x=0;x<stride;x++){
      const a = x>=ch? cur[x-ch]:0, bb=prev[x], c = x>=ch? prev[x-ch]:0;
      let v=line[x];
      if(f===1) v+=a; else if(f===2) v+=bb; else if(f===3) v+=((a+bb)>>1);
      else if(f===4){ const pp=a+bb-c, pa=Math.abs(pp-a), pb=Math.abs(pp-bb), pc=Math.abs(pp-c);
        v += (pa<=pb&&pa<=pc)?a:(pb<=pc?bb:c); }
      cur[x]=v&255;
    }
  }
  return {w,h,ch,px};
}
function bbox(img, pred){
  let minX=1e9,minY=1e9,maxX=-1,maxY=-1,n=0;
  for(let y=0;y<img.h;y++)for(let x=0;x<img.w;x++){
    const i=(y*img.w+x)*img.ch;
    if(pred(img.px[i],img.px[i+1],img.px[i+2],img.px[i+3])){ n++; if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y; }
  }
  return n?{x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1,n}:null;
}
module.exports={readPNG,bbox};
if(require.main===module){
  for(const p of process.argv.slice(2)){
    const img=readPNG(p);
    console.log('===',p,img.w+'x'+img.h);
    const green = bbox(img,(r,g,b,a)=> a>0 && g>150 && g-r>70 && g-b>40);
    const blue  = bbox(img,(r,g,b,a)=> a>0 && b>110 && b-r>50 && b-g>40);
    const white = bbox(img,(r,g,b,a)=> a>0 && r>235 && g>235 && b>235);
    const dark  = bbox(img,(r,g,b,a)=> a>200 && r<40 && g<40 && b<40);
    console.log(' green(zöld elem):',JSON.stringify(green));
    console.log(' blue:',JSON.stringify(blue));
    console.log(' white:',JSON.stringify(white));
    console.log(' near-black:',JSON.stringify(dark));
  }
}
