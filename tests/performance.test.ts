import { mkdir, writeFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { createPlan, DEFAULT_PROFILE } from '@/domain/planner';
import { buildPrompt } from '@/server/gemini-prompt';
import { CITIES, GOALS } from '@/domain/contracts';

it('measures bounded planning and worst catalog grounding without network calls', async () => {
  for (let index = 0; index < 100; index++) createPlan(DEFAULT_PROFILE);
  const samples: number[] = [];
  for (let index = 0; index < 1000; index++) {
    const start = performance.now();
    const plan = createPlan({ ...DEFAULT_PROFILE, aqi: index % 501 });
    expect(plan.actions).toHaveLength(6);
    samples.push(performance.now() - start);
  }
  const totalMs = samples.reduce((sum, value) => sum + value, 0);
  const ordered = [...samples].sort((a, b) => a - b);
  let largestPromptBytes = 0;
  for (const city of CITIES) {
    for (const goal of GOALS) {
      const prompt = buildPrompt({
        profile: { ...DEFAULT_PROFILE, city },
        goal,
      });
      largestPromptBytes = Math.max(
        largestPromptBytes,
        Buffer.byteLength(prompt),
      );
    }
  }
  expect(totalMs).toBeLessThan(2000);
  expect(largestPromptBytes).toBeLessThanOrEqual(6000);
  const evidence = {
    node: process.version,
    iterations: samples.length,
    totalMs,
    meanMs: totalMs / samples.length,
    p95Ms: ordered[949],
    largestPromptBytes,
    scope:
      'Local synthetic six-action planning including assertion overhead; not deployed latency.',
  };
  await mkdir('test-results', { recursive: true });
  await writeFile(
    'test-results/domain-performance.json',
    JSON.stringify(evidence, null, 2),
  );
});
