#!/bin/sh
# count.sh - count the lines of files, with a total
# usage: ./count.sh FILE...      (without FILE: every .txt file here)
# Read it to see a loop, a condition and arithmetic in a shell script.

if [ $# -eq 0 ]; then
    files=$(ls *.txt 2>/dev/null)
else
    files="$*"
fi

total=0
for f in $files; do
    if [ -f "$f" ]; then
        n=$(wc -l < "$f")
        echo "$f: $n lines"
        total=$((total + n))
    else
        echo "$f: no such file" >&2
    fi
done
echo "total: $total lines"
