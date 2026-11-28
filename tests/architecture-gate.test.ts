import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';

const execute = promisify(execFile);
const script = path.resolve('scripts/check-architecture.mjs');

async function runGate(files: Record<string, string>) {
  const directory = await mkdtemp(
    path.join(tmpdir(), 'breathprint-architecture-'),
  );
  try {
    for (const [name, contents] of Object.entries(files)) {
      const target = path.join(directory, name);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, contents);
    }
    try {
      const { stdout } = await execute(process.execPath, [script], {
        cwd: directory,
      });
      return { passed: true, output: stdout };
    } catch (error) {
      if (!(error instanceof Error) || !('stderr' in error)) throw error;
      return { passed: false, output: String(error.stderr) };
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

it('accepts aliases, explicit JS-to-TS imports, type imports, external Zod and inward barrels', async () => {
  const result = await runGate({
    'src/domain/value.ts':
      "import { z } from 'zod'; export const value=z.number(); export type Value=number;",
    'src/domain/index.ts': "export * from './value';",
    'src/components/view.tsx':
      "import {value} from '@/domain'; import type {Value} from '../domain/value.js'; type Other=import('../domain').Value; export const output=value;",
  });
  expect(result.passed).toBe(true);
  expect(result.output).toContain('Architecture PASS: 3');
});

it.each([
  "import '../server/secret';",
  "export * from '../server/secret';",
  "export type {Secret} from '../server/secret';",
  "type Secret=import('../server/secret').Secret;",
  "const secret=import('../server/secret');",
  'const secret=import(`../server/secret`);',
  "const secret=require('../server/secret');",
  "import secret = require('../server/secret');",
])('rejects forbidden domain dependency syntax: %s', async (source) => {
  const result = await runGate({
    'src/domain/leak.ts': source,
    'src/server/secret.ts': 'export const secret=1; export type Secret=number;',
  });
  expect(result.passed).toBe(false);
  expect(result.output).toContain('domain imports src/server/secret.ts');
});

it('resolves index barrels and rejects transitive browser imports through a shared module', async () => {
  const result = await runGate({
    'src/components/view.ts':
      "import {secret} from '../shared'; export const value=secret;",
    'src/shared/index.ts': "export * from '../server/secret';",
    'src/server/secret.ts': 'export const secret=1;',
  });
  expect(result.passed).toBe(false);
  expect(result.output).toContain(
    'src/components/view.ts: browser imports server code',
  );
});

it('follows dynamic imports to server-only modules outside named server directories', async () => {
  const result = await runGate({
    'src/client/feature.ts':
      "export const load=()=>import('../shared/protected');",
    'src/shared/protected.ts': "import 'server-only'; export const secret=1;",
  });
  expect(result.passed).toBe(false);
  expect(result.output).toContain(
    'src/client/feature.ts: browser imports server code',
  );
});

it('accepts an app client entry whose imports stay within browser-safe modules', async () => {
  const result = await runGate({
    'src/app/widget.tsx':
      "'use client'; import {value} from '../domain/value'; export const output=value;",
    'src/domain/value.ts': 'export const value=1;',
  });
  expect(result.passed).toBe(true);
});

it.each(['src/app/widget.tsx', 'src/features/widget.tsx'])(
  'rejects direct server imports from a directive-defined client entry: %s',
  async (entry) => {
    const result = await runGate({
      [entry]:
        "'use client'; import {secret} from '@/server/secret'; export const value=secret;",
      'src/server/secret.ts': 'export const secret=1;',
    });
    expect(result.passed).toBe(false);
    expect(result.output).toContain(`${entry}: browser imports server code`);
  },
);

it('follows app client entries through dynamic imports and barrels to protected code', async () => {
  const result = await runGate({
    'src/app/widget.tsx':
      "// A comment before the directive is valid.\n'use strict';\n'use client';\nexport const load=()=>import('../shared');",
    'src/shared/index.ts': "export * from '../private/secret';",
    'src/private/secret.ts': "import 'server-only'; export const secret=1;",
  });
  expect(result.passed).toBe(false);
  expect(result.output).toContain(
    'src/app/widget.tsx: browser imports server code',
  );
});

it.each([
  "// 'use client' is mentioned in a comment only.\n",
  "/* 'use client'; */\n",
  "const note='use client';\n",
  "function note(){'use client';}\n",
  '`use client`;\n',
])(
  'does not mistake non-directive text for a client boundary: %s',
  async (prefix) => {
    const result = await runGate({
      'src/app/page.tsx': `${prefix}import {secret} from '../server/secret'; export const value=secret;`,
      'src/server/secret.ts': 'export const secret=1;',
    });
    expect(result.passed).toBe(true);
  },
);

it.each([
  "const target='./value'; import(target);",
  "export const value=require('./'+'value');",
])('fails closed for computed dependency targets', async (source) => {
  const result = await runGate({ 'src/domain/feature.ts': source });
  expect(result.passed).toBe(false);
  expect(result.output).toContain('non-static import cannot be checked');
});

it('rejects an unresolved local import instead of silently omitting its edge', async () => {
  const result = await runGate({
    'src/domain/feature.ts': "import './missing';",
  });
  expect(result.passed).toBe(false);
  expect(result.output).toContain('unresolved local import ./missing');
});

it('detects circular imports through index files', async () => {
  const result = await runGate({
    'src/domain/first.ts':
      "export {second} from './second'; export const first=1;",
    'src/domain/second/index.ts':
      "import {first} from '../first'; export const second=first;",
  });
  expect(result.passed).toBe(false);
  expect(result.output).toContain('Import cycle');
});

it('counts trailing blank physical lines toward the production file limit', async () => {
  const result = await runGate({
    'src/domain/large.ts': `export const value=1;\n${'\n'.repeat(400)}`,
  });
  expect(result.passed).toBe(false);
  expect(result.output).toContain('exceeds 400 physical lines');
});

it('rejects suppressed checks and domain imports of CSS assets', async () => {
  const result = await runGate({
    'src/domain/leak.ts': "// @ts-ignore\nimport './style.css';",
    'src/domain/style.css': 'body { color:red; }',
  });
  expect(result.passed).toBe(false);
  expect(result.output).toContain('forbidden suppression');
  expect(result.output).toContain('domain imports src/domain/style.css');
});
