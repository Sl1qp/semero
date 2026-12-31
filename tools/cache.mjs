// Run from the project root after changing any static file.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const paths = ['index.html', 'manifest.webmanifest'];
for (const folder of ['assets', 'css', 'js', 'data']) {
  for (const file of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (file.isFile() && !file.name.startsWith('.'))
      paths.push(file.parentPath.replaceAll('\\', '/') + '/' + file.name);
  }
}
const hash = (data) => createHash('sha256').update(data);
const files = JSON.stringify(
  paths.sort().map((p) => [p, hash(readFileSync(p)).digest('base64')]),
  null,
  1
);
// The hosting provider may inject markup after a build. Bundle the exact
// offline document alongside the manifest so both refer to the same bytes.
const shell = JSON.stringify(readFileSync('index.html', 'utf8'));
const worker = `const SHELL=${shell};\n` + readFileSync('tools/worker.txt', 'utf8');
const version = hash(files + worker)
  .digest('hex')
  .slice(0, 16);
writeFileSync('sw.js', `const VERSION='${version}';\nconst FILES=${files};\n${worker}`);
console.log(version, paths.length + ' resources');
