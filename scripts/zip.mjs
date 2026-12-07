import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';

const distDir = path.resolve(process.cwd(), 'dist');
if (!fs.existsSync(distDir)) {
  console.error('dist/ directory not found. Run `npm run build` first.');
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
const zip = new JSZip();

function addDir(currentDir, zipFolder) {
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      addDir(fullPath, zipFolder.folder(entry.name));
    } else {
      zipFolder.file(entry.name, fs.readFileSync(fullPath));
    }
  }
}

addDir(distDir, zip);

const outFile = path.resolve(process.cwd(), `autofill-ai-v${pkg.version}.zip`);
const content = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
fs.writeFileSync(outFile, content);
console.log(`Created ${outFile} (${content.length} bytes)`);
