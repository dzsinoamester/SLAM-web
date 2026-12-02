const fs=require('fs');
function hdr(p){
  const b=fs.readFileSync(p);
  const w=b.readUInt32BE(16), h=b.readUInt32BE(20), bd=b[24], ct=b[25];
  return {w,h,bd,ct};
}
for(const p of process.argv.slice(2)) console.log(p.split('/').pop(), hdr(p));
