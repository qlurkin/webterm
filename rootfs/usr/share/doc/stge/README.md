# STGE: Simple Terminal Game Engine

## Installation

### pip

```
pip install git+https://github.com/qlurkin/stge.git
```

### uv

```
uv add git+https://github.com/qlurkin/stge.git
```

## Contributors

- [Lumosity23](https://github.com/Lumosity23)

## In WebTerm

This copy of stge is in /usr/lib/python3/stge: every Python program can
`import stge`. Its examples are here; copy them to your home and run them:

```
cp /usr/share/doc/stge/*.py ~
python tetris.py
```

In the browser there is no termios and no threads: when `sys.platform` is
"emscripten", stge reads the keys at each frame with the `webterm` module
(see man python). Elsewhere it works as before.
