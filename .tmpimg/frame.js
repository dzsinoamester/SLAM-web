const {readPNG}=require('./png.js');
const img=readPNG('C:/Users/gamer/AppData/Local/Temp/freebuff-desktop-pastes/paste-1792782195471-13892.png');
const hex=(x,y)=>{const i=(y*img.w+x)*img.ch;return '#'+[img.px[i],img.px[i+1],img.px[i+2]].map(v=>v.toString(16).padStart(2,'0')).join('');};
console.log('méret', img.w+'x'+img.h);
// A nagy kártya bal széle körül (~x=10..40, y=250)
console.log('--- bal szél vízszintes metszet y=250, x=5..45');
for(let x=5;x<=45;x+=2) console.log(' x='+x, hex(x,250));
console.log('--- felső szél függőleges metszet x=400, y=0..30');
for(let y=0;y<=30;y+=2) console.log(' y='+y, hex(400,y));
