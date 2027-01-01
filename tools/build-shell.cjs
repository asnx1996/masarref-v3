const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.join(__dirname, '..');
const files = ['index.html','manifest.json','icon-192.png','icon-512.png','icon-512-maskable.png',
  'apple-touch-icon.png','logo.svg','logo-mark.svg','fonts.css','styles.css','appearance.css',
  'appearance.js','motion.css','motion.js','ui27.css','ui27.js','voice.js','core.js','app.js','i18n.js','decor.js','holmes.js','books.js','fluid.js','a11y.js','boot.js',
  'vendor/supabase-2.58.0.min.js'];
function walk(dir) {
  for(const ent of fs.readdirSync(path.join(root,dir),{withFileTypes:true})) {
    const p = dir + '/' + ent.name;
    if(ent.isDirectory()) walk(p);
    else if(/\.(css|woff2)$/.test(p)) files.push(p);
  }
}
walk('fonts');
const manifest = Object.fromEntries(files.sort().map(p => {
  let bytes = fs.readFileSync(path.join(root,p));
  if(/\.(html|js|css|json|svg)$/.test(p)) bytes = Buffer.from(bytes.toString('utf8').replace(/\r\n/g,'\n'));
  return ['./'+p, createHash('sha256').update(bytes).digest('hex')];
}));
const file = path.join(root,'sw.js');
const old = fs.readFileSync(file,'utf8');
const next = old.replace(/\/\/ SHELL_MANIFEST_START[\s\S]*?\/\/ SHELL_MANIFEST_END/,
  '// SHELL_MANIFEST_START\nconst SHELL_DIGESTS = '+JSON.stringify(manifest,null,2)+';\n// SHELL_MANIFEST_END');
if(process.argv.includes('--check')) {
  if(next !== old) throw new Error('Stale app shell manifest: run node tools/build-shell.cjs');
} else fs.writeFileSync(file,next);
console.log('Verified shell entries: '+files.length);
