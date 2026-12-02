const {readPNG,bbox}=require('./png.js');
function sub(img, x0,y0,x1,y1, pred){
  let minX=1e9,minY=1e9,maxX=-1,maxY=-1,n=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=(y*img.w+x)*img.ch;
    if(pred(img.px[i],img.px[i+1],img.px[i+2],img.px[i+3])){n++;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}
  }
  return n?{x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1,n}:null;
}
const green=(r,g,b)=>Math.abs(r-0x11)<14&&Math.abs(g-0xe2)<14&&Math.abs(b-0x81)<14;
const blue =(r,g,b)=> b>120 && b-r>60 && b-g>50;
const white=(r,g,b)=> r>238&&g>238&&b>238;

const A='C:/Users/gamer/AppData/Local/Temp/freebuff-desktop-pastes/paste-1792780031402-13892.png';
const B='C:/Users/gamer/AppData/Local/Temp/freebuff-desktop-pastes/paste-1792780067736-13892.png';
const a=readPNG(A), b=readPNG(B);
console.log('--- A (jelenlegi) 363x97');
console.log(' kör (zöld, y<75,x<110):', JSON.stringify(sub(a,0,0,110,75,green)));
console.log(' zöld vonal (y>72):', JSON.stringify(sub(a,0,72,363,97,green)));
console.log(' kék pirula:', JSON.stringify(sub(a,0,0,363,97,blue)));
console.log(' fehér szöveg (x>95):', JSON.stringify(sub(a,95,0,363,97,white)));
console.log('--- B (cél) 514x152');
console.log(' kör (zöld):', JSON.stringify(sub(b,0,0,140,152,green)));
console.log(' kék pirula:', JSON.stringify(sub(b,140,0,514,152,blue)));
console.log(' fehér szöveg (x>150,y<95):', JSON.stringify(sub(b,150,0,514,95,white)));
