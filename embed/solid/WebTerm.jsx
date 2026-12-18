// WebTerm for Solid 2.0.
//
// Copy the WebTerm site (index.html, src/, rootfs.json, var/...) into the
// public/ folder of your Solid project, as public/webterm/ (npm run export --
// ../my-site/public/webterm), and this file into your sources. WebTerm is
// loaded at run time from webterm/src/webterm.js: it is not bundled, so it
// stays exactly what runs on the standalone page.
//
//   const [term, setTerm] = createSignal(null);
//   const t = createWebTermState(term);
//   const made = t.check((wt) => wt.fs.isDir('~/projects'));
//
//   <WebTerm storageKey="course-1" onReady={setTerm} style={{ height: '420px' }} />
//   <p>{made() ? '✅' : '⬜'} create the folder ~/projects</p>
import { createEffect, createMemo, createSignal, onSettled } from 'solid-js';

// public/webterm/ of the site; with Vite, its `base` (e.g. '/my-repo/' on GitHub Pages) is included.
const DEFAULT_SRC = `${import.meta.env?.BASE_URL ?? '/'}webterm/src/webterm.js`;

/**
 * The terminal. Props:
 *  - src: URL of webterm.js (default: webterm/src/webterm.js under the site's base URL)
 *  - storageKey: where the files are saved in the browser (default "embedded");
 *    null for a fresh computer each time
 *  - files: { path: content } written at start (kept if they already exist)
 *  - user, env, motd, autofocus, var: see createWebTerm() in src/webterm.js
 *  - onReady(api): called with the API once the terminal has started
 *  - onError(error)
 *  - class, style: of the element that contains the terminal (give it a height)
 * The options are read once, when the terminal starts.
 */
export function WebTerm(props) {
  let el;
  onSettled(() => {
    let api = null;
    let gone = false;
    const { src = DEFAULT_SRC, onReady, onError, class: _c, style: _s, ...options } = props;
    if (!('storageKey' in options)) options.storageKey = 'embedded';
    // an absolute URL: bundlers (Vite) leave it alone, the browser loads it as is
    import(/* @vite-ignore */ new URL(src, document.baseURI).href)
      .then((m) => m.createWebTerm(el, options))
      .then((wt) => {
        if (gone) { wt.dispose(); return; }
        api = wt;
        onReady?.(wt);
      })
      .catch((e) => (onError ? onError(e) : console.error(e)));
    return () => {
      gone = true;
      api?.dispose();
    };
  });
  return <div ref={el} class={props.class} style={props.style ?? { height: '400px' }} />;
}

/**
 * Reactive view of a terminal, for checking what the student did.
 * `term` is an accessor that returns the API (or null before onReady).
 *
 * Returns accessors that update by themselves:
 *  - ready(): the terminal is running
 *  - cwd(), user(), home(), status(), history()
 *  - commands(): command lines typed since the terminal started (or the last
 *    reset): [{ line, status, cwd, newCwd }]
 *  - lastCommand()
 *  - programs(): programs run since then: [{ argv, path, cwd, status, hidden }]
 *    (hidden ones were started by wt.exec(), not by the student)
 *  - check(fn): an accessor of fn(api), recomputed after every command and file change
 *  - exists(path), isFile(path), isDir(path), readFile(path) (null if missing): accessors
 */
export function createWebTermState(term) {
  const [fsTick, setFsTick] = createSignal(0);
  const [cmdTick, setCmdTick] = createSignal(0);
  const commands = [];
  const programs = [];

  // listen to the terminal while it exists (the cleanup runs when it changes or on unmount)
  createEffect(
    () => term(),
    (wt) => {
      if (!wt) return;
      const bumpFs = () => setFsTick((n) => n + 1);
      const bumpCmd = () => setCmdTick((n) => n + 1);
      const offs = [
        wt.on('change', bumpFs),
        wt.on('reset', () => { commands.length = 0; programs.length = 0; bumpFs(); bumpCmd(); }),
        wt.on('command', (c) => { commands.push(c); bumpCmd(); }),
        wt.on('exec', (e) => { programs.push(e); bumpCmd(); }),
        wt.on('cwd', bumpCmd),
      ];
      return () => offs.forEach((off) => off());
    },
  );

  // reads the terminal and tracks every change
  const live = (fn, fallback = null) => () => {
    fsTick(); cmdTick();
    const wt = term();
    if (!wt) return fallback;
    try { return fn(wt); } catch { return fallback; }
  };

  return {
    ready: () => !!term(),
    cwd: live((wt) => wt.cwd),
    user: live((wt) => wt.user),
    home: live((wt) => wt.home),
    status: live((wt) => wt.status),
    history: live((wt) => wt.history, []),
    commands: live(() => [...commands], []),
    lastCommand: live(() => commands[commands.length - 1] ?? null),
    programs: live(() => [...programs], []),
    check: (fn) => createMemo(live((wt) => !!fn(wt), false)),
    exists: (p) => live((wt) => wt.fs.exists(p), false),
    isFile: (p) => live((wt) => wt.fs.isFile(p), false),
    isDir: (p) => live((wt) => wt.fs.isDir(p), false),
    readFile: (p) => live((wt) => wt.fs.tryReadFile(p)),
  };
}
