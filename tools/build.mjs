// Builds rootfs.json, the "disk image" of the simulated computer, from the
// rootfs/ folder. WebAssembly text files (rootfs/usr/src/*.wat) are compiled
// to binaries in /bin.
//
//   node tools/build.mjs
import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROOTFS = join(ROOT, 'rootfs');

// Repair commands that can never be removed or changed, so that a student can
// always recover, even after "rm -r /bin". They stay usable when PATH is broken
// too, by typing their full path: /bin/factory-reset
const PROTECTED = new Set(['/bin/factory-reset', '/bin/resetfs', '/dev/null']);

async function walk(dir, out = []) {
  for (const name of (await readdir(dir)).sort()) {
    if (name === '.DS_Store' || name === '.gitkeep') continue;
    const p = join(dir, name);
    const st = await stat(p);
    if (st.isDirectory()) { out.push({ dir: true, p }); await walk(p, out); }
    else out.push({ dir: false, p });
  }
  return out;
}

function isText(buf) {
  if (buf.includes(0)) return false;
  try { new TextDecoder('utf-8', { fatal: true }).decode(buf); return true; } catch { return false; }
}

let wabt = null;
async function compileWat(name, source) {
  if (!wabt) {
    try { wabt = await (await import('wabt')).default(); }
    catch { throw new Error('the "wabt" package is needed to compile .wat files: run npm install'); }
  }
  const mod = wabt.parseWat(name, source);
  try { return Buffer.from(mod.toBinary({}).buffer); } finally { mod.destroy(); }
}

export async function buildImage() {
  const entries = [];
  const add = (path, buf, mode) => {
    if (isText(buf)) entries.push({ path, type: 'file', mode, text: buf.toString('utf8') });
    else entries.push({ path, type: 'file', mode, base64: buf.toString('base64') });
  };
  for (const { dir, p } of await walk(ROOTFS)) {
    const path = '/' + relative(ROOTFS, p).split('\\').join('/');
    if (dir) { entries.push({ path, type: 'dir', mode: 0o755 }); continue; }
    const buf = await readFile(p);
    const executable = path.startsWith('/bin/') || buf.subarray(0, 2).toString() === '#!';
    add(path, buf, executable ? 0o755 : 0o644);
    if (path.startsWith('/usr/src/') && path.endsWith('.wat')) {
      add('/bin/' + basename(path, '.wat'), await compileWat(path, buf.toString('utf8')), 0o755);
    }
  }
  for (const e of entries) if (PROTECTED.has(e.path)) e.immutable = true;
  entries.sort((a, b) => (a.path < b.path ? -1 : 1));
  const version = createHash('sha1').update(JSON.stringify(entries)).digest('hex').slice(0, 12);
  return { version, entries };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const image = await buildImage();
  await writeFile(join(ROOT, 'rootfs.json'), JSON.stringify(image));
  console.log(`rootfs.json: ${image.entries.length} entries, version ${image.version}`);
}
