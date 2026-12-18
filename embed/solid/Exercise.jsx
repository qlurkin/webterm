// An example of an exercise page that uses <WebTerm> and checks the student's work.
import { createSignal, For } from 'solid-js';
import { WebTerm, createWebTermState } from './WebTerm.jsx';

export function Exercise() {
  const [term, setTerm] = createSignal(null);
  const t = createWebTermState(term);

  // checks are plain functions of the terminal: they are re-run after every command and file change
  const steps = [
    { text: 'Create a folder projects in your home directory', done: t.isDir('~/projects') },
    { text: 'Go into it with cd', done: () => t.cwd() === `${t.home()}/projects` },
    { text: 'Write hello.py there, which prints Hello',
      done: t.check((wt) => /print\(\s*["']Hello["']\s*\)/.test(wt.fs.tryReadFile('~/projects/hello.py') ?? '')) },
    { text: 'Run it with python hello.py',
      done: () => t.programs().some((p) => !p.hidden && p.argv[0] === 'python' && p.argv[1] === 'hello.py' && p.status === 0) },
  ];

  // a check that runs the student's program out of sight
  const [output, setOutput] = createSignal('');
  const test = async () => {
    const r = await term().exec('python hello.py', { cwd: '~/projects' });
    setOutput(r.status === 0 ? `It printed: ${r.stdout.trim()}` : `It failed (status ${r.status}):\n${r.stderr}`);
  };

  return (
    <section>
      <h2>Exercise: your first files</h2>
      <ol class="steps">
        <For each={steps}>{(step) => <li data-done={step.done() ? 'yes' : 'no'}>{step.done() ? '✅' : '⬜'} {step.text}</li>}</For>
      </ol>
      <p>
        <button disabled={!t.ready()} onClick={() => { term().run('ls -l'); term().focus(); }}>Type ls -l for me</button>{' '}
        <button disabled={!t.ready()} onClick={test}>Test my program</button>{' '}
        <button disabled={!t.ready()} onClick={() => term().reset()}>Start again</button>
      </p>
      <pre class="output">{output()}</pre>
      <p class="cwd">Current directory: {t.cwd()}</p>
      <WebTerm
        storageKey="exercise-1"
        files={{ '~/EXERCISE.txt': 'Follow the steps above the terminal.\n' }}
        onReady={setTerm}
        style={{ height: '380px', 'border-radius': '8px' }}
      />
    </section>
  );
}
