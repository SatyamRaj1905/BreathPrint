import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';

async function collect(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const groups = await Promise.all(
    entries.map((entry) => {
      const file = path.join(directory, entry.name);
      return entry.isDirectory()
        ? collect(file)
        : [file.split(path.sep).join('/')];
    }),
  );
  return groups.flat();
}

function isClientEntry(source) {
  for (const statement of source.statements) {
    if (
      !ts.isExpressionStatement(statement) ||
      !ts.isStringLiteral(statement.expression)
    )
      return false;
    if (statement.expression.text === 'use client') return true;
  }
  return false;
}

function analyzeModule(file, text, errors) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const targets = new Set();
  function add(argument) {
    if (argument && ts.isStringLiteralLike(argument))
      targets.add(argument.text);
    else errors.push(`${file}: non-static import cannot be checked`);
  }
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) add(node.moduleSpecifier);
    } else if (ts.isImportTypeNode(node)) {
      add(
        ts.isLiteralTypeNode(node.argument) ? node.argument.literal : undefined,
      );
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference)
    ) {
      add(node.moduleReference.expression);
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
          node.expression.text === 'require'))
    ) {
      add(node.arguments[0]);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return { imports: targets, clientEntry: isClientEntry(source) };
}

function resolveTarget(file, name, available) {
  if (!name.startsWith('@/') && !name.startsWith('.')) return undefined;
  const base = name.startsWith('@/')
    ? path.posix.join('src', name.slice(2))
    : path.posix.join(path.posix.dirname(file), name);
  const stem = base.replace(/\.jsx?$/, '');
  const candidates = [
    base,
    `${stem}.ts`,
    `${stem}.tsx`,
    `${base}/index.ts`,
    `${base}/index.tsx`,
  ];
  return {
    base,
    target: candidates.find((candidate) => available.has(candidate)),
  };
}

function browserFile(file) {
  return file.startsWith('src/client/') || file.startsWith('src/components/');
}

function checkCycles(graph, errors) {
  const complete = new Set();
  const active = new Set();
  function visit(file) {
    if (active.has(file)) {
      errors.push(`Import cycle at ${file}`);
      return;
    }
    if (complete.has(file)) return;
    active.add(file);
    for (const target of graph.get(file) ?? []) visit(target);
    active.delete(file);
    complete.add(file);
  }
  for (const file of graph.keys()) visit(file);
}

function checkBrowserReachability(graph, serverFiles, browserRoots, errors) {
  const parents = new Map();
  for (const [file, targets] of graph) {
    for (const target of targets) {
      const incoming = parents.get(target) ?? [];
      incoming.push(file);
      parents.set(target, incoming);
    }
  }
  const protectedFiles = new Set(serverFiles);
  const pending = [...serverFiles];
  while (pending.length) {
    const target = pending.pop();
    for (const parent of parents.get(target) ?? []) {
      if (protectedFiles.has(parent)) continue;
      protectedFiles.add(parent);
      pending.push(parent);
    }
  }
  for (const file of browserRoots) {
    if (protectedFiles.has(file))
      errors.push(
        `${file}: browser imports server code directly or transitively`,
      );
  }
}

const allFiles = await collect('src');
const available = new Set(allFiles);
const files = allFiles.filter((file) => /\.tsx?$/.test(file));
const graph = new Map();
const errors = [];
const serverFiles = new Set();
const browserRoots = new Set();
for (const file of files) {
  const text = await readFile(file, 'utf8');
  const physicalLines = text.split('\n').length - Number(text.endsWith('\n'));
  if (physicalLines > 400) errors.push(`${file}: exceeds 400 physical lines`);
  if (/eslint-disable|@ts-ignore|@ts-expect-error|\bas any\b/.test(text))
    errors.push(`${file}: forbidden suppression or cast`);
  const { imports, clientEntry } = analyzeModule(file, text, errors);
  if (browserFile(file) || clientEntry) browserRoots.add(file);
  const edges = [];
  if (
    file.startsWith('src/server/') ||
    file.startsWith('src/application/') ||
    imports.has('server-only')
  )
    serverFiles.add(file);
  for (const name of imports) {
    const local = resolveTarget(file, name, available);
    if (!local) {
      if (
        file.startsWith('src/domain/') &&
        name !== 'zod' &&
        !name.startsWith('zod/')
      )
        errors.push(`${file}: domain imports ${name}`);
      continue;
    }
    if (!local.target) {
      errors.push(`${file}: unresolved local import ${name}`);
      continue;
    }
    if (
      file.startsWith('src/domain/') &&
      (!local.target.startsWith('src/domain/') || !/\.tsx?$/.test(local.target))
    )
      errors.push(`${file}: domain imports ${local.target}`);
    if (/\.tsx?$/.test(local.target)) edges.push(local.target);
  }
  graph.set(file, edges);
}
checkCycles(graph, errors);
checkBrowserReachability(graph, serverFiles, browserRoots, errors);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(
  `Architecture PASS: ${files.length} production TS/TSX files; AST-checked domain/browser boundaries, dynamic imports and barrels; no cycles or suppressions; physical line limit400.`,
);
