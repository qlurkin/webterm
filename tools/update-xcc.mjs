// Downloads the C compiler (xcc, by tyfkda, MIT license) into rootfs/:
//   rootfs/bin/cc            the compiler, itself a WebAssembly program
//   rootfs/usr/include/      the C header files (stdio.h...)
//   rootfs/usr/lib/          the C library (wcrt0.a, wlibc.a)
// They come from the bundle that xcc's own online demo uses.
//
//   node tools/update-xcc.mjs      (then: npm run build)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, cpSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOTFS = join(dirname(fileURLToPath(import.meta.url)), '..', 'rootfs');
const ZIP = 'https://tyfkda.github.io/xcc/wccfiles.zip';
const LICENSE = 'https://raw.githubusercontent.com/tyfkda/xcc/main/LICENSE';

const tmp = mkdtempSync(join(tmpdir(), 'xcc-'));
try {
  const zip = Buffer.from(await (await fetch(ZIP)).arrayBuffer());
  writeFileSync(join(tmp, 'wcc.zip'), zip);
  execFileSync('unzip', ['-q', join(tmp, 'wcc.zip'), '-d', join(tmp, 'x')]);
  cpSync(join(tmp, 'x/usr/bin/cc'), join(ROOTFS, 'bin/cc'));
  rmSync(join(ROOTFS, 'usr/include'), { recursive: true, force: true });
  cpSync(join(tmp, 'x/usr/include'), join(ROOTFS, 'usr/include'), { recursive: true });
  mkdirSync(join(ROOTFS, 'usr/lib'), { recursive: true });
  for (const f of ['wcrt0.a', 'wlibc.a']) cpSync(join(tmp, 'x/usr/lib', f), join(ROOTFS, 'usr/lib', f));
  mkdirSync(join(ROOTFS, 'usr/share/doc/xcc'), { recursive: true });
  writeFileSync(join(ROOTFS, 'usr/share/doc/xcc/LICENSE'), await (await fetch(LICENSE)).text());
  console.log(`xcc updated (${zip.length} bytes downloaded)`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
