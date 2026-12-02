const fs = require('fs');
const vm = require('vm');
const file = process.argv[2] || 'playlist.html';
const html = fs.readFileSync(file, 'utf8');
const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
let m, n = 0, bad = 0;
while ((m = re.exec(html)) !== null) {
  n++;
  try {
    new vm.Script(m[1], { filename: file + '#script' + n });
    console.log('script ' + n + ': OK (' + m[1].length + ' chars)');
  } catch (e) {
    bad++;
    console.log('script ' + n + ': SYNTAX ERROR -> ' + e.message);
  }
}
console.log('inline scripts checked: ' + n + ', errors: ' + bad);
process.exit(bad ? 1 : 0);
