// Copies the files of the web site (and only them) into a folder, ready to be
// published: a folder of a GitHub Pages repository, or public/webterm/ of a
// Solid (Vite) project.
//
//   npm run export -- FOLDER [--no-var]
//
// It rebuilds rootfs.json and var/index.txt first. Files already in FOLDER are
// replaced; other files there are left alone. --no-var does not copy var/
// (when the exercises in FOLDER/var are managed there).
import { cp, mkdir, writeFile, readdir } from 'node:fs/promises';
import { join, resolve, relative, dirname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildImage } from './build.mjs';
import { varIndex } from './var-index.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const noVar = args.includes('--no-var');
const target = args.find((a) => !a.startsWith('--'));
if (!target) {
  console.error('usage: npm run export -- FOLDER [--no-var]');
  process.exit(2);
}
const DEST = resolve(target);
const inside = relative(ROOT, DEST);
if (!inside || (!inside.startsWith('..') && !isAbsolute(inside))) {
  console.error(`export: ${DEST} is inside the WebTerm project: choose a folder outside it`);
  process.exit(2);
}

const image = await buildImage();
await writeFile(join(ROOT, 'rootfs.json'), JSON.stringify(image));
await mkdir(join(ROOT, 'var'), { recursive: true });
await writeFile(join(ROOT, 'var', 'index.txt'), await varIndex());

const skip = (src) => !/[\\/](\.DS_Store|\.gitkeep)$/.test(src);
const items = ['index.html', 'style.css', 'coi-sw.js', 'rootfs.json', 'src', ...(noVar ? [] : ['var'])];
await mkdir(DEST, { recursive: true });
for (const item of items) {
  await cp(join(ROOT, item), join(DEST, item), { recursive: true, force: true, filter: skip });
}
const count = async (d) => (await readdir(d, { recursive: true })).length;
console.log(`WebTerm exported to ${DEST} (${await count(DEST)} files and folders)`);
console.log(`disk image version ${image.version}, ${image.entries.length} entries`);
