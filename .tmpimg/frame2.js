const {readPNG}=require('./png.js');
const img=readPNG('.tmpimg/after-fix.png');
const hex=(x,y)=>{const i=(y*img.w+x)*img.ch;return '#'+[img.px[i],img.px[i+1],img.px[i+2]].map(v=>v.toString(16).padStart(2,'0')).join('');};
console.log('méret', img.w+'x'+img.h);
// TRENDING kártya bal széle: y=760 körül (a screenshot alján lévő kártya), x=30..60
console.log('--- TRENDING hero bal szél, y=760, x=28..70');
for(let x=28;x<=70;x+=2) console.log(' x='+x, hex(x,760));
console.log('--- TRENDING hero felső szél, x=400, y=695..730');
for(let y=695;y<=730;y+=2) console.log(' y='+y, hex(400,y));
