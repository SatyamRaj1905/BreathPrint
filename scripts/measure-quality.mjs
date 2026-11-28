import { ESLint } from 'eslint';
import { writeFile, mkdir } from 'node:fs/promises';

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
await mkdir('test-results', { recursive: true });
await writeFile('test-results/quality.json', JSON.stringify(maxima, null, 2));
console.log('Measured production maxima:', maxima);
if (
  !maxima.files ||
  maxima.complexity > 10 ||
  maxima.functionLines > 60 ||
  maxima.fileLines > 400
)
  process.exit(1);
