# WebTerm: a simulated computer for teaching

A web page that behaves like a small Unix computer: a terminal, a shell, a file
system, and programs stored as files in `/bin`. Students can navigate with
`cd`/`ls`/`pwd`, read files with `cat`, edit them with `nano` or `vim`, run Python
programs, and see that every command, even `ls`, is just an executable file
found through the `PATH` variable.

Everything runs in the browser and is saved in it (IndexedDB for the files, `localStorage` for the history and user name). There is no server-side code.

## Running it

```sh
npm install        # only needed to compile the WebAssembly examples (.wat)
npm start          # http://localhost:8080
```

`serve.mjs` sends the headers that make the page *cross-origin isolated* (see
below) and rebuilds the disk image on each page load, so edits in `rootfs/`
show up after a reload.

## Publishing the standalone site (GitHub Pages or any static host)

The site is plain static files: no server-side code, no build step on the host. It
works at the root of a site or in any subfolder (all its paths are relative).

1. **Export the files** into a folder of the web site, for example a `webterm/` folder
   in the repository of your GitHub Pages site (`<user>.github.io`):

   ```sh
   npm install                                   # once
   npm run export -- ../<user>.github.io/webterm
   ```

   This rebuilds `rootfs.json`, then copies the only files the site needs:
   `index.html`, `style.css`, `coi-sw.js`, `rootfs.json` and `src/`.
   (By hand: run `npm run build` and copy the same files.) It never touches `var/`,
   neither in WebTerm nor in the destination: put your files for `/var` there yourself
   (see below).
2. **Publish:** commit and push that repository. If GitHub Pages is not enabled yet:
   *Settings → Pages → Build and deployment → Deploy from a branch*, choose the branch
   and `/ (root)`.
3. **Open** `https://<user>.github.io/webterm/`. On the first visit the page reloads itself
   once: GitHub Pages cannot send the *cross-origin isolation* headers that Python and C
   need, so the small service worker `coi-sw.js` adds them. HTTPS is required (GitHub
   Pages has it; `localhost` also works).

**Updating.** Run the export again and push. Students keep their files: when the disk image
has changed, only `/bin`, `/usr` and `/etc` are replaced in their saved computer.

**Several copies.** Each folder has its own saved files in the browser, so `/webterm/` and
`/test/webterm/` on the same site do not share anything.

**Other hosts.** Any static host works the same way. If it can send HTTP headers, send
`Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`
on every file. The page then needs no reload (the service worker stays unused).

### Adding files without rebuilding: `var/`

The `var/` folder of the web site is mounted **read-only at `/var`**. Its files are
downloaded each time the page opens and are not stored in the browser, so they don't
use its storage. Put exercises, data files and scripts there for students.
Files starting with `#!` (scripts) or WebAssembly binaries are executable.

Because a static host cannot list a folder, `var/index.txt` lists the files, one
path per line, relative to `var/`:

```
README.txt
examples/fizzbuzz.py
data/cities.csv
```

Edit it by hand (for example in GitHub's web editor), or regenerate it with `npm run var`.
The dev server serves it as it is (when there is no `var/index.txt`, it lists all the files of
`var/`, without writing the file). `npm run export` does not copy `var/`: copy it, or
manage it directly in the published folder. Without `var/index.txt` there is simply no `/var`.
Students can read, run and copy these files (`mount` shows the mounts), and Python
can `open()` them, but any change gives `Read-only file system`.

## What students get

| | |
|---|---|
| Navigation | `pwd cd ls tree find` |
| Files | `cat less head tail xxd img touch mkdir rmdir cp mv rm chmod download mount umount basename dirname` |
| Text | `wc grep sort uniq cut tr tee seq diff printf` |
| Environment | `env export unset read which` (`PATH`, `HOME`, `PWD`, `OLDPWD`…) |
| Programs | `python`, `nano`, `vim` (`vi`), `sh`, `cc` (C compiler), `wat2wasm` / `wasm2wat`, `hello` and `upper` (WebAssembly) |
| Misc | `man help echo test [ true false clear history date whoami chuser colorscheme resetfs factory-reset` |

Files move between the real computer and the simulated one: `download FILE` (a folder
becomes a `.zip`), and drag and drop onto the terminal copies files and folders into the
current directory. Existing files are never overwritten, and the size limit is 20 MB per file.

`mount -p` mounts a **folder of the real computer** in `/mnt` (the browser asks which one):
every change made in the terminal is written to it at once, and changes made with other
programs appear when the page gets the focus back. `mount` prints a warning, because a
file removed there with `rm` is deleted for good, without going to the trash; `mount -r -p`
mounts it read-only. The browser remembers the folder: after a reload it is mounted again,
or `mount /mnt/NAME` asks for the permission again. `umount` detaches it.
This needs Chrome or Edge (File System Access API); Firefox and Safari only give a
read-only copy. The whole folder is read into memory: at most 5000 files and 200 MB
(`src/hostfs.js`).

The shell supports quoting, `$VAR`, `"$@"`, `$(command)`, `$((arithmetic))`, `~`,
globbing (`*.py`), pipes `|`, redirections `> >> < 2> 2>&1 >&2` (and `/dev/null`),
`;  &&  ||`, `NAME=value`, `if`/`elif`/`else`, `for`, `while`, `until`, `break`,
`continue`, `exit`, multi-line commands (with a `> ` prompt), scripts (`sh FILE` or `#!/bin/sh`),
Tab completion, history (↑/↓), Ctrl+C (also in loops), Ctrl+L. Not supported: functions,
`case`, `( … )` groups, background jobs, here-documents. `/home/student/README.txt` is a guided tour.

## Configuration

`~/.config/webterm.toml` is read again each time it changes (for example when saved in `nano`):

```toml
[terminal]
colorscheme = "catppuccin-mocha"   # a file in /etc/colorschemes or ~/.config/colorschemes
font_size = 15
cursor_blink = true
cursor_style = "block"             # block, underline, bar
# font_family = "Menlo, monospace"

[prompt]
format = '{bold}{green}\u@\h{reset}:{bold}{blue}\w{reset}\$ '
```

* **Prompt:** uses bash-like escapes: `\u` user, `\h` host (`/etc/hostname`), `\w`/`\W`
  directory, `\t` time, `\d` date, `\?` last exit status, `\$`, and `\n` for a prompt on several lines.
  Styles are written in braces: `{red}`, `{bright_cyan}`, `{bold}`, `{dim}`, `{reset}`, or any color like `{#ff8800}`.
* **Color schemes:** each one is a small TOML file (`background`, `foreground`, `cursor`,
  `selection`, plus `[normal]` and `[bright]` with the 8 ANSI colors). The image includes
  Catppuccin (all 4 flavors), Dracula, Tokyo Night (night, storm, day), Rosé Pine (main, moon, dawn),
  Gruvbox (dark, light), Nord, Solarized (dark, light), One Dark, Monokai, Kanagawa, Everforest and Classic.
  Students can add their own in `~/.config/colorschemes/`.
* **The `colorscheme` command:** lists the schemes with a preview, and `colorscheme dracula` updates the config file.
* **Errors:** mistakes in the file (bad syntax, unknown setting, missing scheme) are shown in
  yellow before the next prompt, and the defaults are used instead. TOML is parsed by `src/toml.js`.

## Using WebTerm in a Solid 2.0 site

The terminal is also a component: `src/webterm.js` exports `createWebTerm(element, options)`,
which starts a whole computer inside an element and returns an object to read its files and
follow what the student does (the standalone page uses it too: `src/main.js` is 5 lines).
`embed/solid/WebTerm.jsx` wraps it for Solid 2.0, with helpers to check exercises.
WebTerm is **not bundled** with the site: it is copied into `public/` and loaded at run
time, exactly as on the standalone page.

### 1. The Solid project

For an existing Solid 2.0 + Vite project, only check `vite.config.js` below. A new project:

```sh
mkdir my-course && cd my-course
npm init -y
npm pkg set type=module scripts.dev=vite scripts.build="vite build" scripts.preview="vite preview"
npm install solid-js@2 @solidjs/web@2
npm install -D vite vite-plugin-solid@next      # @next: the plugin version for Solid 2.0
mkdir -p src public
```

`vite.config.js`:

```js
import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';

// Python and C in WebTerm need a "cross-origin isolated" page (see step 4)
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  // base: '/my-course/',   // only for a GitHub Pages project site (step 6)
  plugins: [solid()],
  server: { headers },      // npm run dev
  preview: { headers },     // npm run preview
});
```

`index.html` (the service worker script of step 4 goes in its `<head>` for GitHub Pages):

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>My course</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/index.jsx"></script>
</body>
</html>
```

`src/index.jsx`:

```jsx
import { render } from '@solidjs/web';
import { Lesson } from './Lesson.jsx';

render(() => <Lesson />, document.getElementById('root'));
```

With TypeScript, set `"jsx": "preserve"` and `"jsxImportSource": "@solidjs/web"` in `tsconfig.json`.

### 2. Copy WebTerm into the project

From the WebTerm folder:

```sh
npm run export -- ../my-course/public/webterm
cp coi-sw.js ../my-course/public/                 # only for GitHub Pages (step 4)
cp embed/solid/WebTerm.jsx ../my-course/src/
```

`public/webterm/` is served as is at `<site>/webterm/` (the standalone terminal even works
there, at `<site>/webterm/index.html`). Commit it with the project. WebTerm must be on the
**same origin** as the course: browsers only start Web Workers (Python, C) from their own site,
so it cannot be loaded from another domain, such as your WebTerm GitHub Pages.

### 3. Show a terminal and check the student's work

`src/Lesson.jsx`:

```jsx
import { createSignal, For } from 'solid-js';
import { WebTerm, createWebTermState } from './WebTerm.jsx';

export function Lesson() {
  const [term, setTerm] = createSignal(null);   // the API, once the terminal has started
  const t = createWebTermState(term);           // accessors that follow the terminal

  const steps = [
    { text: 'Create a folder projects in your home directory', done: t.isDir('~/projects') },
    { text: 'Go into it', done: () => t.cwd() === `${t.home()}/projects` },
    { text: 'Write hello.py, which prints Hello',
      done: t.check((wt) => (wt.fs.tryReadFile('~/projects/hello.py') ?? '').includes('print')) },
    { text: 'Run it with python hello.py',
      done: () => t.programs().some((p) => !p.hidden && p.argv.join(' ') === 'python hello.py' && p.status === 0) },
  ];

  return (
    <>
      <ol>
        <For each={steps}>{(step) => <li>{step.done() ? '✅' : '⬜'} {step.text}</li>}</For>
      </ol>
      <WebTerm
        storageKey="lesson-1"
        files={{ '~/lesson1.txt': 'Follow the steps above the terminal.\n' }}
        onReady={setTerm}
        style={{ height: '420px' }}
      />
    </>
  );
}
```

`embed/solid/Exercise.jsx` is a longer example, with buttons that type a command for the
student, test their program out of sight (`term().exec(...)`), and start again.

**`<WebTerm>` props.** They are read once, when the terminal starts.

| Prop | |
|---|---|
| `style`, `class` | of the element that holds the terminal. **Give it a height** (default 400px); the terminal follows its size |
| `storageKey` | name under which the files, history and user name are saved in the browser (default `"embedded"`). One key per course or lesson; terminals open at the same time should not share one. `null`: nothing saved, a new computer at each visit |
| `files` | `{ path: text }` written at start if they do not exist yet. Paths can start with `~` |
| `user`, `env`, `motd`, `var`, `autofocus` | see the options of `createWebTerm` below |
| `onReady(api)` | called with the API once the terminal has started (see the API reference below) |
| `onError(error)` | it could not start (for example `rootfs.json` not found) |
| `src` | URL of `webterm.js`. Default: `webterm/src/webterm.js` under Vite's `base` |

The terminal stops (its programs too) when the component is removed.

**`createWebTermState(term)`** takes the accessor of the API and returns accessors. They are
updated after every command, every program and every change of a file:

| | |
|---|---|
| `ready()` | the terminal has started |
| `cwd()`, `home()`, `user()`, `status()`, `history()` | the shell's directory, home, user name, last exit status, command lines typed |
| `isDir(p)`, `isFile(p)`, `exists(p)`, `readFile(p)` | each returns an accessor (`readFile`: the text, or `null`) |
| `check((wt) => …)` | an accessor of any test on the API (`wt.fs`, `wt.cwd`…), as a boolean |
| `commands()`, `lastCommand()` | command lines typed since the terminal started: `{ line, status, cwd, newCwd }` |
| `programs()` | programs that ran: `{ argv, path, cwd, status, hidden }`. Scripts' commands are included; `hidden` ones were started by the page with `exec()` |

`commands()` and `programs()` start empty on each visit and after a reset. To check that
something was done during an earlier visit, use the files, or `history()` (it is saved).

### 4. Cross-origin isolation (for Python and C)

Python, `cc` and WebAssembly programs need `SharedArrayBuffer`, which browsers only give to
*cross-origin isolated* pages. Without it, the shell, the files, `vim` and the other
commands work, and `python` prints an explanation instead of running.

* **`npm run dev` / `npm run preview`:** done by the `headers` of step 1.
* **A host that can send headers** (Netlify, Vercel, Cloudflare Pages, nginx…): send
  `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`
  on every page.
* **GitHub Pages** (no headers): use the service worker. Copy `coi-sw.js` to `public/`
  (step 2) and add this to the `<head>` of the project's `index.html`. Vite replaces
  `%BASE_URL%`. On the first visit, the page reloads once:

  ```html
  <script>
    // WebTerm: makes the page cross-origin isolated on hosts that cannot send headers
    if (!window.crossOriginIsolated && window.isSecureContext && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('%BASE_URL%coi-sw.js').then(() => {
        if (sessionStorage.getItem('coi-reload')) return; // avoid reload loops
        const reload = () => { sessionStorage.setItem('coi-reload', '1'); location.reload(); };
        // reload once the service worker controls the page
        if (navigator.serviceWorker.controller) reload();
        else navigator.serviceWorker.addEventListener('controllerchange', reload);
      });
    } else {
      sessionStorage.removeItem('coi-reload');
    }
  </script>
  ```

Isolation applies to the whole site. Images, fonts, videos and scripts loaded from
*other* sites must then allow it: with CORS (`<img crossorigin src=…>`, which the other
site must accept) or a `Cross-Origin-Resource-Policy: cross-origin` header sent by that
site. Iframes of other sites (YouTube…) are blocked. Files of your own site are not
affected. If some pages need such content, serve them without isolation (with headers,
only on the pages that have a terminal), or do without Python and C.

### 5. Try it

```sh
npm run dev        # http://localhost:5173
```

### 6. Deploying the Solid site on GitHub Pages

1. In `vite.config.js`, set `base` to the folder of the site: `'/my-course/'` for
   `https://<user>.github.io/my-course/`, or leave it out for `https://<user>.github.io/`.
   `<WebTerm>` and the service worker follow it.
2. Do step 4 (service worker).
3. Build and publish `dist/`. The simplest is GitHub Actions: in the repository,
   *Settings → Pages → Source: GitHub Actions*, then add `.github/workflows/deploy.yml`:

   ```yaml
   name: Deploy to GitHub Pages
   on:
     push:
       branches: [main]
     workflow_dispatch:
   permissions:
     contents: read
     pages: write
     id-token: write
   concurrency:
     group: pages
     cancel-in-progress: true
   jobs:
     deploy:
       runs-on: ubuntu-latest
       environment:
         name: github-pages
         url: ${{ steps.deployment.outputs.page_url }}
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with:
             node-version: 22
             cache: npm
         - run: npm ci
         - run: npm run build
         - uses: actions/configure-pages@v5
         - uses: actions/upload-pages-artifact@v3
           with:
             path: dist
         - id: deployment
           uses: actions/deploy-pages@v4
   ```

   Or run `npm run build` and push the content of `dist/` to the branch GitHub Pages serves.
4. With a client-side router, GitHub Pages answers 404 to the lesson URLs opened directly:
   copy `dist/index.html` to `dist/404.html` after the build (or use a hash router).

### 7. Updating WebTerm

Run `npm run export -- ../my-course/public/webterm` again (and copy `WebTerm.jsx` if it
changed). Students keep their files, as on the standalone site.

### Troubleshooting

| Symptom | Cause |
|---|---|
| Nothing appears | the element has no height (`style={{ height: '400px' }}`), or `webterm.js` was not found: check the browser console and that `<site>/webterm/rootfs.json` opens |
| `python: this page is not cross-origin isolated` | the headers of step 4 are missing (in the browser console, `crossOriginIsolated` must be `true`) |
| GitHub Pages: the page reloads at each visit, and Python still says it is not isolated | `coi-sw.js` is not at `<site>/coi-sw.js` (step 2), the script of step 4 is missing, or the site is not on HTTPS |
| An image or font of the course disappeared | it comes from another site that does not allow isolation (step 4) |
| `Failed to fetch dynamically imported module …/webterm.js?import` | an old copy of `WebTerm.jsx`: the current one loads `webterm.js` by a full URL, which Vite does not touch |
| Python takes a few seconds the first time | it is downloaded (about 10 MB, then cached by the browser). One Python runs per page: an `exec('python …')` waits while the student's program runs |

### Without Solid (plain JavaScript, or another framework)

`embed/demo.html` is an exercise page without a framework. The same pattern works in React,
Vue or Svelte: create the terminal when the component is mounted, `dispose()` it when it is removed.

```js
import { createWebTerm } from '/webterm/src/webterm.js';

const wt = await createWebTerm(document.querySelector('#term'), { storageKey: 'lesson-1' });
wt.on('command', ({ line, status }) => console.log(line, status));
await wt.waitFor(() => wt.fs.isFile('~/hello.py'));
const { status, stdout } = await wt.exec('python hello.py', { stdin: '42\n' });
```

### API reference

| Options of `createWebTerm` | |
|---|---|
| `storageKey` | where files, history and user name are saved in the browser. Terminals with the same key share them (only one should be open at a time). `null`: nothing saved, a new computer each time. Default (no key): one per page folder, as on the standalone page |
| `files` | `{ path: text }` written at start, if they do not exist yet (`overwrite: true` to replace them). Paths may start with `~` |
| `user`, `env` | user name of a new computer, extra environment variables |
| `motd` | `false`: no welcome message; a string: this message instead |
| `var` | `false`: no `/var` |
| `base` | URL of the WebTerm folder; default: the folder above `src/` |
| `autofocus`, `standalone` | the standalone page sets both |

| The object it returns | |
|---|---|
| `fs` | `exists isFile isDir stat readdir readFile tryReadFile readBytes writeFile writeFiles mkdir rm chmod find resolve`. Paths are relative to the shell's directory, `~` is the home |
| `cwd`, `env`, `user`, `home`, `status`, `history`, `busy` | the state of the shell (`status`: of the last command line) |
| `on(event, fn)` | returns a function that stops listening. Events: `command` `{ line, status, cwd, newCwd }` (a command line has finished), `exec` `{ argv, path, cwd, status, hidden }` (any program, scripts' commands included), `change` (a file changed), `cwd`, `output` (text written to the screen), `drop`, `reset` |
| `waitFor(check, { timeout, signal })` | resolves when `check(wt)` is truthy; it is tried after every command and change |
| `exec(line, { stdin, cwd, env })` | runs a command line out of sight: `{ status, stdout, stderr }`. Not shown, not in the history; its programs have `hidden: true` in `exec` events |
| `run(line)`, `type(text)`, `interrupt()` | type a command (and Enter), type keys, Ctrl+C |
| `screen({ all })` | the text on the screen (with the scrollback) |
| `reset()` | the files as in a new computer, plus `files` (like `resetfs`) |
| `factoryReset()` | everything erased; embedded, it restarts in place without reloading the page |
| `focus()`, `fit()`, `dispose()` | the size follows the element by itself; `dispose()` stops its programs and removes it |

`src/webterm.d.ts` has the TypeScript types. There is one Python interpreter per page:
when the page runs `exec('python …')` while the student's program runs, it waits for
its turn. Matplotlib and turtle windows float over the whole page.
In the browser console of the standalone page, `webterm.api` is this object.

## How it works

```
 xterm.js  ──keys──▶  tty.js  ──line──▶  shell.js  ──argv──▶  kernel.js
 (screen)  ◀─text───  (line editor,       (parse, expand,       (find file via PATH,
                       cooked/raw modes)   pipes, redirects)     read its header, run it)
                                                                   │
              ┌───────────────────────────┬──────────────────────┤
          "#!js"                       "\0asm"               "#!/bin/python"
   JavaScript module in /bin     WASI binary, Web Worker       run the interpreter
   main(sys) gets the sys API    (src/workers/wasi-worker.js)  with the script as argument
```

* `src/webterm.js`: starts everything (disk image, saving, mounts, configuration, shell)
  and is the component's API; `src/main.js` uses it for the full page.
* `src/vfs.js`: in-memory file tree (dirs, text and binary files, permission bits), saved as JSON.
  Mounts (`/var`, folders of the computer) are attached to it and are not saved.
* `rootfs/`: the initial disk content. `tools/build.mjs` packs it into `rootfs.json`
  and compiles `rootfs/usr/src/*.wat` into `/bin/*`. Files in `/bin` or starting
  with `#!` are made executable. When the image changes, `/bin`, `/usr` and `/etc` are
  refreshed in saved sessions, but students' files are kept.
* **Executables are real files.** The kernel decides how to run a file from its first bytes,
  like Linux does. A missing `x` permission gives `Permission denied`, an
  empty `PATH` gives `command not found`, and `#!/bin/python` scripts made
  executable with `chmod +x` become new commands.

### Writing a command

Create a file in `rootfs/bin/` (or, inside the simulation, anywhere followed by `chmod +x`):

```js
#!js
// greet - say hello
// usage: greet [NAME]
export default async function main(sys) {
  const name = sys.argv[1] ?? (await sys.stdin.readLine())?.trim() ?? 'world';
  sys.stdout.write(`Hello ${name}\n`);
  return 0;                      // exit status
}
```

The comment lines are what `help` and `help greet` display, and `man greet` makes a
manual page from them. For a fuller page, add a text file `rootfs/usr/share/man/greet`
with sections in capitals (`NAME`, `SYNOPSIS`, `DESCRIPTION`, `EXAMPLES`…); `man hier`
and `man webterm.toml` are such pages for topics rather than commands. The `sys` API:
`argv env cwd stdin.{read,readLine,readAll} stdout.write stderr.write`,
`fs.{resolve,exists,isDir,isFile,stat,readdir,readFile,readBytes,writeFile,appendFile,mkdir,rm,rmdir,rename,copy,chmod,touch,walk}`,
`chdir setenv unsetenv which exec getopt onInterrupt`,
`tty.{isatty,cols,rows,write,raw,onResize}` (full-screen programs, see `nano`),
`runtime.python`. File system errors carry `e.reason` ("No such file or directory"…).

## WebAssembly: what is possible

**It works now.** `/bin/hello` and `/bin/upper` are WebAssembly binaries
(`xxd /bin/hello` shows the `00 61 73 6d` magic number). Their source code,
handwritten WebAssembly text, is in `/usr/src`. They run in a Web Worker
through a WASI layer (`src/workers/wasi-worker.js`) that provides
arguments, environment, stdin/stdout/stderr, files, clocks, random numbers and exit
codes. They work in pipes (`echo hi | upper`), read the keyboard, and stop with Ctrl+C.
Students can rebuild them: `wat2wasm hello.wat` (and `wasm2wat` shows any binary as
text). These two use [WABT](https://github.com/WebAssembly/wabt), loaded from jsDelivr
on first use (about 700 KB).

**File access.** fd 3 is the preopened directory `/`, fd 4 is `.` (the current
directory), as with `wasmtime --dir / --dir .`. When a program opens a file, its
content is copied into the worker; reads and writes work on that copy, which is
written back when the file is closed or the program ends. `stat`, `mkdir`, `unlink`,
`rename` and reading a directory are sent to the page at once: the worker posts the
request and sleeps (`Atomics.wait`) until the page's `FsServer` (`src/runtime.js`)
has done it on the real file system. So the file system's rules apply (protected
files, read-only `/var`), and changes are saved like any other. A file written by a
program that starts with `\0asm` becomes executable, since WASI has no `chmod`.

**A C compiler.** `/bin/cc` is [xcc](https://github.com/tyfkda/xcc) by tyfkda (MIT
license), a small C compiler that is itself WebAssembly and writes WASI programs:
`cc hello.c -o hello && ./hello`. Its headers are in `/usr/include` and its C library
in `/usr/lib`, about 540 KB in all. They come from the bundle of xcc's online demo;
`node tools/update-xcc.mjs` downloads the latest one (then `npm run build`). Its C
library reports every failed `open()` as "No such file or directory".

**Blocking input** is the hard part. A WASI program calls `fd_read` and expects
to wait until the user types, but JavaScript in a page cannot block. The worker
therefore sleeps with `Atomics.wait` on a `SharedArrayBuffer`, and the page
wakes it with the line typed. `SharedArrayBuffer` needs cross-origin isolation
(the COOP/COEP headers), which is why `serve.mjs` and `coi-sw.js` exist. Python's
`input()` works the same way.

**Python is itself WebAssembly**: `/bin/python` is a short launcher for
CPython compiled to WebAssembly ([Pyodide](https://pyodide.org)), loaded from
the jsDelivr CDN on first use (about 10 MB, a few seconds, then cached). Python
works directly on the simulated file system: the worker mounts `WEBTERM_FS`, a small
Emscripten file system written in JavaScript (`src/workers/python-worker.js`), on
`/bin`, `/etc`, `/home`, `/mnt`, `/tmp`, `/usr` and `/var`. It sends each operation
(open, stat, listdir, rename, unlink...) to the page as a system call, as WASI programs
do. Nothing is copied in advance, so a big mounted folder costs nothing. A file is
fetched when it is opened and written back when it is closed, and the page enforces
its rules (read-only `/var`, protected files). `/dev` and `/lib` stay Pyodide's own
(its devices and standard library), and moving a file between two of those
directories gives `Cross-device link`, as between two disks on Linux (`shutil.move`
copies instead). It relies on Emscripten's internal file system interface, so
check Python after upgrading Pyodide (see "Updating Python" below).

**Packages** (numpy, scipy, sympy, matplotlib, pandas… all of
[Pyodide's packages](https://pyodide.org/en/stable/usage/packages-in-pyodide.html))
are downloaded from the CDN the first time they are imported: numpy is about 3 MB,
scipy 14 MB more. `import` cannot wait for a download, so the worker finds the imports
of a program before running it, including those of the user's own modules next to it,
and those of each line typed in the interactive interpreter. An import hidden from
that scan (e.g. `importlib.import_module(name)`) fails unless the package was loaded
earlier.

**Windows.** `src/wm.js` is a small window system over the terminal: windows with a
title bar (to move them), a resize corner and a close button, in the colors of the
color scheme; the keyboard stays with the terminal. matplotlib's `plt.show()` opens
each figure in one (`src/workers/webterm_mpl.py` renders it as a PNG in the worker
and sends it to the page). Commands in `/bin` can open windows too, with `sys.gui`:
`sys.gui.open({ title, width, height })` returns a window whose `body` is an HTML
element to draw in (e.g. a `<canvas>`), and `sys.gui.showImage({ title, src, width, height })`
shows an image.

**Turtle.** Pyodide has no tkinter, so it has no `turtle` either: `src/workers/turtle.py`
is a replacement with the same functions and classes (forward, circle, color, fills,
write, stamps, shapes, speed, tracer, Screen, Turtle, several turtles...), with the
animation timing of CPython's turtle. It computes the geometry and sends drawing
commands to `src/turtle.js`, which draws them in a window with a `<canvas>`. A
command that takes time on the screen waits until it is drawn (through the system
call channel), so `print` and the drawing stay in step and Ctrl+C stops both.
Missing: keyboard and mouse events, undo, `bgpic`, `setworldcoordinates`.

**vim.** `/bin/vim` (`vi` starts it) is a Vim clone written for WebTerm, in one JavaScript
program. It has the modes (normal, insert, replace, visual by characters or lines, the command
line), counts, operators with motions and text objects, registers (`"+` is the clipboard of the
computer), undo/redo, `.`, macros, marks, the jump list, keyword completion, and the main `:`
commands with ranges: `:s` (Vim regular expressions, translated to JavaScript ones), `:g`, `:normal`,
`:sort`, `:m`, `:t`, `:!cmd` and filters, `:r !cmd`, several files (`:n`), mappings, `:set` and
`~/.vimrc` (vim script there is skipped). The syntax highlighting (Python, C, JavaScript/JSON, shell,
WAT, TOML, Markdown, vim script) uses the 16 ANSI colors, so it follows the color scheme; Python
files get Vim's PEP 8 settings. Not there: windows, tabs, block visual mode, folds, vim script.
`:help` inside vim lists everything.

**Terminal programs and games.** Python's `termios` and threads do not exist in the
browser, so the `webterm` module gives the raw keyboard instead: `raw_mode(True)`,
`read_keys()` (what was typed since the last call, escape sequences included) and
`raw_mode(False)`; raw mode ends with the program anyway, and Ctrl+C still interrupts
it. `os.get_terminal_size()` asks the page, and at the end of each run the functions
registered with `atexit` run and a custom `sys.excepthook` is honoured, as on a real
exit. `/usr/lib/python3` is on `sys.path`: it holds
[stge](https://github.com/qlurkin/stge), a simple terminal game engine, in a version
that also runs here (it detects `sys.platform == "emscripten"`), with its examples in
`/usr/share/doc/stge`.

**Adding compiled programs.** Any WASI program can be dropped into `rootfs/bin/`
as a binary file (no extension):

```sh
# C, with wasi-sdk               # Rust
clang --target=wasm32-wasi \     cargo build --target wasm32-wasip1 --release
  -O2 -o rootfs/bin/prog prog.c
```

Since WASI programs can use files, real tools compiled to WASI (for example
Lua or coreutils) could replace the JavaScript commands one by one. Bigger
compilers exist as WebAssembly too (Clang with `@yowasp/clang`, tens of MB), but
Rust, Zig and Odin compilers do not run well in a browser yet.

## Updating Python (Pyodide)

Python is [Pyodide](https://pyodide.org) (CPython compiled to WebAssembly), loaded from the
jsDelivr CDN. Its version is in **one place**, at the top of `src/workers/python-worker.js`:

```js
const PYODIDE_VERSION = '314.0.8';
```

The packages (numpy, matplotlib…) come with it: each Pyodide version has its own set,
so they are updated together.

### 1. Choose the version

Read the [Pyodide changelog](https://pyodide.org/en/stable/project/changelog.html) from the
current version up to the new one, looking for the points of step 2. Check that the new
version is on the CDN: `https://cdn.jsdelivr.net/pyodide/v<VERSION>/full/pyodide.mjs` must open.
Then change `PYODIDE_VERSION`.

### 2. What can break

WebTerm relies on these parts of Pyodide (all in `src/workers/python-worker.js` unless noted):

| What | Used for | If it changed |
|---|---|---|
| `loadPyodide`, `setStdout`/`setStderr`/`setStdin`, `registerJsModule`, `setInterruptBuffer`, `checkInterrupt`, `runPython` | starting Python, its input/output, `import webterm`, Ctrl+C | Python does not start, or output, `input()` or Ctrl+C stop working. These are Pyodide's public API: the changelog lists their changes |
| `loadPackagesFromImports` (with `messageCallback`/`errorCallback`) and `pyodide.code.find_imports` | downloading the packages a program imports | `import numpy` fails with `ModuleNotFoundError` |
| **Emscripten's internal file system API**: `FS.mount`/`unmount`, `FS.createNode`, `FS.lookupNode`, `FS.analyzePath`, `FS.mkdirTree`, and the `node_ops`/`stream_ops` that `WEBTERM_FS` implements | Python working on the files of the simulated computer | the most fragile part: it is not a public API. Python cannot open or list files, or starts with `python: cannot show /home`. Compare `WEBTERM_FS` with `MEMFS` in the new `pyodide.asm.mjs`, the model it follows |
| the Python code of `RUNNER` (same file): `os.get_terminal_size`, `time.sleep` (made interruptible), `sys.excepthook`, `atexit`, tracebacks without WebTerm's own frames (`/lib/`, `<exec>`) | programs behave as in a real terminal | a new Python version may change the standard library or the traceback format |
| `src/workers/webterm_mpl.py`: matplotlib's backend classes (`_Backend`, `FigureManagerBase`, `FigureCanvasAgg`) | `plt.show()` opens a window | figures do not appear. `RUNNER` also hides a matplotlib 3.10 warning: remove that filter once matplotlib is fixed |
| Pyodide's package list | `import scipy`, `sympy`, `pandas`… | a package can be renamed or dropped: see the list of [packages in Pyodide](https://pyodide.org/en/stable/usage/packages-in-pyodide.html) |

`turtle.py` and `stge` are plain Python and only depend on the standard library.

### 3. Test

Start the development server (`npm start`), open the page, drag and drop
`tools/python-selftest.py` onto the terminal, then:

```sh
python python-selftest.py --all
```

It checks the file system (read, write, binary, rename, errors, read-only `/var`, protected
files, moves between mounts), `import webterm`, `time.sleep`, turtle, stge, numpy, the
matplotlib backend, scipy and sympy. It should end with `18 passed, 0 failed`.
Without `--all` it skips scipy and sympy (about 30 MB to download).

Then check by hand what needs a person:

| Type | Expected |
|---|---|
| `python`, then `1+1`, `input('? ')`, `exit()`, and `python` again | the interpreter works, and starts again after `exit()` |
| `python guess.py` | the game reads what you type |
| `python -c "while True: pass"`, then Ctrl+C | `KeyboardInterrupt`, the prompt comes back at once, `echo $?` gives 130 |
| `python -c "import time; time.sleep(60)"`, then Ctrl+C | the same (not `python did not respond to Ctrl+C`) |
| `python -c "1/0"` | a traceback with only `File "<string>", line 1`, then `ZeroDivisionError` |
| `python -c "open('x.txt', 'w').write('hi')"; cat x.txt` | `hi` |
| `python -c "import matplotlib.pyplot as plt; plt.plot([1, 3, 2]); plt.show()"` | a window with the plot |
| `python spiral.py` | a turtle window draws a spiral; closing it stops the program |
| `python /usr/share/doc/stge/tetris.py` | the game runs; the arrow keys work; `q` quits and the terminal is clean |
| `embed/demo.html` (on the development server) | all four steps turn green when you do them |

### 4. Publish

Upload `src/workers/python-worker.js` (or run `npm run export` again). Students' browsers
download the new Pyodide (about 10 MB, more with packages) the next time they run
`python`. Their files are not affected. To go back, put the previous version back.

### Without the CDN (offline classrooms)

Download the Pyodide release archive (`pyodide-<VERSION>.tar.bz2`, from Pyodide's GitHub
releases) and extract it into the site, for example into `pyodide/`. Then set `INDEX_URL`
in `src/workers/python-worker.js` to that folder:
`new URL('../../pyodide/', import.meta.url).href`. The full archive is large, because it
contains every package; only the files that are used are downloaded by the browsers.
xterm.js comes from the CDN too (`index.html` and `src/webterm.js`).

## Deliberate simplifications

* `cd` and `export` are programs in `/bin` (as requested). On real Unix they *must*
  be shell built-ins, because a process cannot change its parent's directory or
  environment. `help cd` explains this to students. All shell variables are environment variables.
* Pipes run their commands one after the other, passing the whole output along,
  not concurrently.
* One user, no ownership, no symbolic links. Only the `x` permission bit is enforced.
* Shell scripts have no functions, `case` or background jobs (see above).
* xterm.js and Pyodide come from the jsDelivr CDN, so the page needs Internet access.
  For offline classrooms, they can be served locally instead (change the URLs in
  `index.html`, `src/webterm.js` and `src/workers/python-worker.js`; see "Updating Python").
