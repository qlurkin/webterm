"""Checks that Python works in WebTerm, after an update of Pyodide.

Run it inside WebTerm: drag and drop this file onto the terminal, then
    python python-selftest.py          (add --all to also test scipy and sympy)
It prints one line per check and ends with a summary; the exit status is 0
when everything passed. See "Updating Python" in the README.
"""
import errno
import os
import shutil
import sys
import time
import traceback

ALL = '--all' in sys.argv
results = []


def check(name):
    """Decorator: run the function now and record ok / FAIL."""
    def run(fn):
        try:
            fn()
            results.append((name, None))
            print(f'ok    {name}')
        except Exception as e:
            results.append((name, e))
            print(f'FAIL  {name}: {type(e).__name__}: {e}')
            traceback.print_exc(limit=3)
        return fn
    return run


def expect_errno(code, fn):
    try:
        fn()
    except OSError as e:
        assert e.errno == code, f'errno {e.errno} ({errno.errorcode.get(e.errno)}), expected {errno.errorcode[code]}'
        return
    raise AssertionError(f'no error, expected {errno.errorcode[code]}')


print(f'Python {sys.version.split()[0]}, {sys.platform}, in {os.getcwd()}')
WORK = os.path.abspath('selftest.tmp')
shutil.rmtree(WORK, ignore_errors=True)


# ---- the simulated file system (WEBTERM_FS in src/workers/python-worker.js)

@check('make a directory, write and read a text file')
def _():
    os.makedirs(f'{WORK}/a/b')
    with open(f'{WORK}/a/b/t.txt', 'w', encoding='utf-8') as f:
        f.write('héllo ✓\n')
    with open(f'{WORK}/a/b/t.txt', encoding='utf-8') as f:
        assert f.read() == 'héllo ✓\n'


@check('append, seek, stat size')
def _():
    p = f'{WORK}/a/b/t.txt'
    with open(p, 'a', encoding='utf-8') as f:
        f.write('more\n')
    with open(p, 'rb') as f:
        f.seek(-5, os.SEEK_END)
        assert f.read() == b'more\n'
    assert os.stat(p).st_size == len('héllo ✓\nmore\n'.encode())


@check('binary file of 1 MB')
def _():
    data = bytes(range(256)) * 4096
    with open(f'{WORK}/big.bin', 'wb') as f:
        f.write(data)
    with open(f'{WORK}/big.bin', 'rb') as f:
        assert f.read() == data


@check('listdir, walk, pathlib glob')
def _():
    import pathlib
    assert sorted(os.listdir(WORK)) == ['a', 'big.bin']
    assert [d for d, _, _ in os.walk(WORK)] == [WORK, f'{WORK}/a', f'{WORK}/a/b']
    assert [p.name for p in pathlib.Path(WORK).glob('**/*.txt')] == ['t.txt']


@check('rename, remove, rmdir, rmtree')
def _():
    os.rename(f'{WORK}/a/b/t.txt', f'{WORK}/a/u.txt')
    assert os.path.isfile(f'{WORK}/a/u.txt') and not os.path.exists(f'{WORK}/a/b/t.txt')
    os.remove(f'{WORK}/a/u.txt')
    os.rmdir(f'{WORK}/a/b')
    shutil.rmtree(f'{WORK}/a')
    assert os.listdir(WORK) == ['big.bin']


@check('missing file: FileNotFoundError')
def _():
    expect_errno(errno.ENOENT, lambda: open(f'{WORK}/nothing.txt'))


@check('chdir and relative paths')
def _():
    here = os.getcwd()
    os.chdir(WORK)
    try:
        assert os.path.exists('big.bin')
    finally:
        os.chdir(here)


@check('move between two mounts (/tmp and home): EXDEV, shutil.move copies')
def _():
    with open('/tmp/selftest-move.txt', 'w') as f:
        f.write('x')
    expect_errno(errno.EXDEV, lambda: os.rename('/tmp/selftest-move.txt', f'{WORK}/moved.txt'))
    shutil.move('/tmp/selftest-move.txt', f'{WORK}/moved.txt')
    assert open(f'{WORK}/moved.txt').read() == 'x'


@check('protected file /bin/resetfs cannot be changed')
def _():
    try:
        open('/bin/resetfs', 'a').close()
    except OSError:
        return
    raise AssertionError('it could be opened for writing')


if os.path.isdir('/var'):
    @check('/var is read-only: EROFS')
    def _():
        expect_errno(errno.EROFS, lambda: open('/var/selftest.txt', 'w'))


# ---- the WebTerm additions in the worker

@check('import webterm, terminal size')
def _():
    import webterm  # noqa: F401  (the page's functions, see registerJsModule)
    cols, rows = shutil.get_terminal_size()
    assert cols > 10 and rows > 5, (cols, rows)


@check('time.sleep (replaced so that Ctrl+C works during it)')
def _():
    t = time.monotonic()
    time.sleep(0.2)
    assert 0.18 <= time.monotonic() - t < 2
    assert time.sleep.__name__ == '_webterm_sliced_sleep'


@check('turtle module (src/workers/turtle.py)')
def _():
    import turtle
    assert hasattr(turtle, 'Turtle') and hasattr(turtle, 'Screen')


@check('stge (/usr/lib/python3)')
def _():
    import stge  # noqa: F401


# ---- packages (downloaded from the CDN the first time)

@check('numpy')
def _():
    import numpy as np
    assert int(np.arange(10).sum()) == 45


@check('matplotlib uses the WebTerm backend, savefig writes a PNG')
def _():
    import matplotlib
    import matplotlib.pyplot as plt
    assert 'webterm' in matplotlib.get_backend().lower(), matplotlib.get_backend()
    fig = plt.figure()
    plt.plot([1, 3, 2])
    plt.text(0.5, 1.5, 'text')
    fig.savefig(f'{WORK}/fig.png')
    plt.close(fig)
    with open(f'{WORK}/fig.png', 'rb') as f:
        assert f.read(8) == b'\x89PNG\r\n\x1a\n'


if ALL:
    @check('scipy')
    def _():
        from scipy import integrate
        assert abs(integrate.quad(lambda x: x * x, 0, 3)[0] - 9) < 1e-9

    @check('sympy')
    def _():
        import sympy
        x = sympy.symbols('x')
        assert sympy.diff(x ** 3, x) == 3 * x ** 2


shutil.rmtree(WORK, ignore_errors=True)
failed = [name for name, e in results if e]
print()
print(f'{len(results) - len(failed)} passed, {len(failed)} failed' + (': ' + ', '.join(failed) if failed else ''))
print('Now do the manual checks of "Updating Python" in the README.')
sys.exit(1 if failed else 0)
