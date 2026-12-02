const {readPNG}=require('./png.js');
const img=readPNG('.tmpimg/actions-now.png');
const w=(x,y)=>{const i=(y*img.w+x)*img.ch;return img.px[i]>170&&img.px[i+1]>170&&img.px[i+2]>170;};
// kártya bal széle ~32; a cím sora ~y=282
let firstText=1e9;
for(let x=20;x<600;x++){ let cnt=0; for(let y=270;y<325;y++) if(w(x,y)) cnt++; if(cnt>2){firstText=x;break;} }
console.log('kártya bal szél: 32, első fehér szöveg-pont: '+firstText+' -> padding = '+(firstText-32)+'px');
