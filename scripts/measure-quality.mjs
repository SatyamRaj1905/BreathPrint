import { ESLint } from 'eslint';
import { writeFile, mkdir, readdir, readFile } from 'node:fs/promises';

async function styleSizes(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const groups = await Promise.all(
    entries.map(async (entry) => {
      const file = `${directory}/${entry.name}`;
      if (entry.isDirectory()) return styleSizes(file);
      if (!file.endsWith('.css')) return [];
      const source = await readFile(file, 'utf8');
      return [
        {
          file,
          lines: source.split('\n').length - Number(source.endsWith('\n')),
        },
      ];
    }),
  );
  return groups.flat();
}

const eslint = new ESLint({
  overrideConfig: {
    rules: {
      complexity: ['error', 0],
      'max-lines-per-function': [
        'error',
        { max: 0, skipBlankLines: true, skipComments: false },
      ],
      'max-lines': [
        'error',
        { max: 0, skipBlankLines: false, skipComments: false },
      ],
    },
  },
});
const reports = await eslint.lintFiles(['src']);
const maxima = {
  complexity: 0,
  functionLines: 0,
  fileLines: 0,
  files: reports.length,
  styleFiles: 0,
  styleFileLines: 0,
};
const keys = {
  complexity: 'complexity',
  'max-lines-per-function': 'functionLines',
  'max-lines': 'fileLines',
};
for (const report of reports) {
  for (const message of report.messages) {
    const key = keys[message.ruleId];
    const value = Number(
      message.message.match(
        /(?:complexity of |lines \(|has too many lines \()([0-9]+)/,
      )?.[1] ?? 0,
    );
    if (key) maxima[key] = Math.max(maxima[key], value);
  }
}
const styles = await styleSizes('src');
maxima.styleFiles = styles.length;
maxima.styleFileLines = Math.max(0, ...styles.map((style) => style.lines));
await mkdir('test-results', { recursive: true });
await writeFile('test-results/quality.json', JSON.stringify(maxima, null, 2));
console.log('Measured production maxima:', maxima);
if (
  !maxima.files ||
  maxima.complexity > 10 ||
  maxima.functionLines > 60 ||
  maxima.fileLines > 400 ||
  maxima.styleFileLines > 400
)
  process.exit(1);
