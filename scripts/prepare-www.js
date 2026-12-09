// Copies the web app into www/ for the Capacitor wrapper.
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), out = path.join(root, 'www');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
for (const p of ['index.html', 'sw.js', 'manifest.webmanifest', 'css', 'js', 'icons', 'design']) fs.cpSync(path.join(root, p), path.join(out, p), { recursive: true });
console.log('www ready');
