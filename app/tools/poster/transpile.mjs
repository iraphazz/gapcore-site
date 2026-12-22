// Converte o motor e o enquadramento (TS) em um script único para a página de captura. Não altera o motor.
import ts from 'typescript';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', '..', 'src', 'engine', 'particles');
const out = join(here, '.tmp');
mkdirSync(out, { recursive: true });

const parts = ['gapcore-figure.ts', 'framing.ts'].map((f) =>
  ts.transpileModule(readFileSync(join(src, f), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None, removeComments: false },
  }).outputText.replace(/^export /gm, '').replace(/^import .*$/gm, '').replace(/^Object\.defineProperty\(exports.*$/gm, ''),
);
writeFileSync(join(out, 'engine.js'), parts.join('\n'));
console.log('ok', join(out, 'engine.js'));
