#!/usr/bin/env bash
# Gera dist/index.html (arquivo único, abre direto no navegador, sem servidor).
# Requer esbuild (ferramenta de build, não é dependência do site).
set -e
cd "$(dirname "$0")"
cat src/figure-part1.ts src/figure-patterns.ts src/figure-part2.ts src/figure-part3.ts > src/gapcore-figure.ts
esbuild src/lab.ts --bundle --format=iife --target=es2019 --minify-syntax --outfile=dist/lab.js --log-level=warning
python3 - <<'PY'
s=open('shell.html').read(); js=open('dist/lab.js').read()
assert '</script' not in js
open('dist/index.html','w').write(s.replace('/*__BUNDLE__*/',js))
PY
echo "ok: dist/index.html"
