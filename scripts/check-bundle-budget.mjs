import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

async function collect(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((entry) => {
        const file = `${directory}/${entry.name}`;
        return entry.isDirectory() ? collect(file) : [file];
      }),
    )
  ).flat();
}
const files = await collect('.next/static');
const budgets = {
  js: { raw: 750000, gzip: 235000 },
  css: { raw: 45000, gzip: 10000 },
};
const results = {};
let exceeded = false;
for (const [type, budget] of Object.entries(budgets)) {
  const buffers = await Promise.all(
    files
      .filter((file) => file.endsWith(`.${type}`))
      .map((file) => readFile(file)),
  );
  if (!buffers.length) throw new Error(`Missing ${type} build output`);
  const raw = buffers.reduce((sum, buffer) => sum + buffer.length, 0);
  const gzip = buffers.reduce(
    (sum, buffer) => sum + gzipSync(buffer).length,
    0,
  );
  results[type] = { files: buffers.length, raw, gzip, budget };
  console.log(
    `${type.toUpperCase()} all static chunks: ${raw} raw / ${gzip} gzip bytes; budget ${budget.raw} / ${budget.gzip}`,
  );
  if (raw > budget.raw || gzip > budget.gzip) exceeded = true;
}
const html = await readFile('.next/server/app/index.html', 'utf8');
const routeScripts = [
  ...html.matchAll(/<script\b([^>]*?)src="([^"]+)"([^>]*)>/g),
]
  .filter((match) => !/noModule/i.test(match[1] + match[3]))
  .map((match) => `.next${match[2].replace('/_next', '')}`);
const uniqueScripts = [...new Set(routeScripts)];
if (!uniqueScripts.length) throw new Error('Missing modern route scripts');
const routeBuffers = await Promise.all(
  uniqueScripts.map((file) => readFile(file)),
);
const modern = {
  raw: routeBuffers.reduce((sum, buffer) => sum + buffer.length, 0),
  gzip: routeBuffers.reduce((sum, buffer) => sum + gzipSync(buffer).length, 0),
  budget: { raw: 650000, gzip: 210000 },
};
results.modernRoute = modern;
console.log(
  `Modern / scripts: ${modern.raw} raw / ${modern.gzip} gzip bytes; budget650000 /210000`,
);
if (modern.raw > modern.budget.raw || modern.gzip > modern.budget.gzip)
  exceeded = true;
await mkdir('test-results', { recursive: true });
await writeFile('test-results/bundle.json', JSON.stringify(results, null, 2));
if (exceeded) {
  console.error('Bundle budget exceeded');
  process.exit(1);
}
console.log(
  'Bundle budget PASS (all chunks is a conservative upper bound for the only application route).',
);
