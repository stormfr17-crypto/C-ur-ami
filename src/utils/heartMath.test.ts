import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPercent,
  computeHeartVisualState,
  getContrastSummary,
  getHeartbeatBpm,
  hasErrors,
  interpolateHeartColors,
  sampleEcgWave,
  validateNameStep,
  validatePeopleStep,
  validateReasonsStep,
} from './heartMath';
import { formatVerdictSummary, parseStoredVerdicts } from './storage';
import { computeWallSummaryStats, filterVerdicts, sortVerdicts } from './wallStats';
import {
  buildSingleShareUrl,
  buildWallShareUrl,
  decodeShareInput,
  encodeSingleVerdictCode,
  mergeVerdicts,
} from './shareCodec';

test('clampPercent clamps out-of-range and non-finite inputs safely', () => {
  assert.equal(clampPercent(-15), 0);
  assert.equal(clampPercent(0), 0);
  assert.equal(clampPercent(49.6), 50);
  assert.equal(clampPercent(150), 100);
  assert.equal(clampPercent(Number.NaN), 0);
});

test('heart color is pure blue at 0% and becomes progressively redder up to 100%', () => {
  const c0 = interpolateHeartColors(0).base;
  const c25 = interpolateHeartColors(25).base;
  const c50 = interpolateHeartColors(50).base;
  const c75 = interpolateHeartColors(75).base;
  const c100 = interpolateHeartColors(100).base;

  // At 0%, strictly blue dominant
  assert.ok(c0.b > 220 && c0.r < 40, `Expected vivid blue at 0%, got ${JSON.stringify(c0)}`);
  // At 100%, strictly red dominant
  assert.ok(c100.r > 210 && c100.b < 80, `Expected vivid red at 100%, got ${JSON.stringify(c100)}`);

  // Red channel rises monotonically from 0% to 100%
  assert.ok(c0.r < c25.r && c25.r < c50.r && c50.r < c75.r && c75.r < c100.r);
  // Blue channel drops monotonically from 0% to 100%
  assert.ok(c0.b >= c25.b && c25.b > c50.b && c50.b > c75.b && c75.b > c100.b);
});

test('computeHeartVisualState derives matching hex, labels, and particle modes', () => {
  const zero = computeHeartVisualState(0);
  assert.equal(zero.percent, 0);
  assert.equal(zero.baseHex, '#1464f6');
  assert.equal(zero.label, 'Glacial');
  assert.equal(zero.particleMode, 'frost');

  const mid = computeHeartVisualState(50);
  assert.equal(mid.label, 'Nuancé');
  assert.equal(mid.particleMode, 'calm');

  const full = computeHeartVisualState(100);
  assert.equal(full.percent, 100);
  assert.equal(full.baseHex, '#e51538');
  assert.equal(full.label, 'Fusionnel');
  assert.equal(full.particleMode, 'ember');
});

test('heartbeat BPM increases monotonically from 0% to 100%', () => {
  const b0 = getHeartbeatBpm(0);
  const b50 = getHeartbeatBpm(50);
  const b100 = getHeartbeatBpm(100);
  assert.equal(b0, 42);
  assert.equal(b100, 116);
  assert.ok(b0 < b50 && b50 < b100);
});

test('sampleEcgWave produces sharp positive R-peak that scales with percentage', () => {
  const lowPeak = sampleEcgWave(0.255, 0);
  const highPeak = sampleEcgWave(0.255, 100);
  const baseline = sampleEcgWave(0.8, 100);

  assert.equal(baseline, 0);
  assert.ok(lowPeak > 0.25);
  assert.ok(highPeak > lowPeak);
});

test('getContrastSummary reports exact point gap and tiered phrasing', () => {
  assert.equal(getContrastSummary(100, 0).gap, 100);
  assert.equal(getContrastSummary(70, 30).gap, 40);
  assert.equal(getContrastSummary(20, 80).gap, 60);
});

test('form validation enforces required name, people, percentages, and reasons', () => {
  assert.equal(hasErrors(validateNameStep('')), true);
  assert.equal(hasErrors(validateNameStep('A')), true);
  assert.equal(hasErrors(validateNameStep('Clara')), false);

  assert.equal(
    hasErrors(
      validatePeopleStep({
        lovedName: '',
        lovedPercent: 90,
        leastName: 'Lucas',
        leastPercent: 0,
      })
    ),
    true
  );
  assert.equal(
    hasErrors(
      validatePeopleStep({
        lovedName: 'Camille',
        lovedPercent: 120,
        leastName: 'Lucas',
        leastPercent: 0,
      })
    ),
    true
  );
  assert.equal(
    hasErrors(
      validatePeopleStep({
        lovedName: 'Camille',
        lovedPercent: 100,
        leastName: 'Lucas',
        leastPercent: 0,
      })
    ),
    false
  );

  assert.equal(hasErrors(validateReasonsStep({ lovedReason: ' ', leastReason: 'Trop froid' })), true);
  assert.equal(
    hasErrors(
      validateReasonsStep({
        lovedReason: 'Toujours là pour moi',
        leastReason: 'Ne répond jamais aux messages',
      })
    ),
    false
  );
});

test('storage parsing ignores corrupt JSON and filters invalid records', () => {
  assert.deepEqual(parseStoredVerdicts('not-json'), []);
  assert.deepEqual(parseStoredVerdicts('{"bad":true}'), []);

  const valid = [
    {
      id: 'v-1',
      userName: 'Clara',
      createdAt: '2026-12-06T10:00:00.000Z',
      loved: { name: 'Camille', percent: 95, reason: 'Toujours solaire' },
      least: { name: 'Lucas', percent: 0, reason: 'Toujours en retard' },
    },
    { id: 'broken' },
  ];

  const parsed = parseStoredVerdicts(JSON.stringify(valid));
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].userName, 'Clara');
  assert.equal(parsed[0].least.percent, 0);

  const summary = formatVerdictSummary(parsed[0]);
  assert.ok(summary.includes('Clara'));
  assert.ok(summary.includes('Camille'));
  assert.ok(summary.includes('95 %'));
  assert.ok(summary.includes('Lucas'));
  assert.ok(summary.includes('0 %'));
});

test('computeWallSummaryStats aggregates averages and largest gap across 3 participants', () => {
  const empty = computeWallSummaryStats([]);
  assert.equal(empty.count, 0);
  assert.equal(empty.maxGapOwner, '');

  const sample = [
    {
      id: '1',
      userName: 'Clara',
      createdAt: '2026-12-06T10:00:00.000Z',
      loved: { name: 'Camille', percent: 100, reason: 'Toujours là' },
      least: { name: 'Lucas', percent: 0, reason: 'Trop froid' },
    },
    {
      id: '2',
      userName: 'Yanis',
      createdAt: '2026-12-06T11:00:00.000Z',
      loved: { name: 'Inès', percent: 86, reason: 'Drôle' },
      least: { name: 'Théo', percent: 20, reason: 'En retard' },
    },
    {
      id: '3',
      userName: 'Lina',
      createdAt: '2026-12-06T09:00:00.000Z',
      loved: { name: 'Sofia', percent: 74, reason: 'Bienveillante' },
      least: { name: 'Hugo', percent: 10, reason: 'Bruyant' },
    },
  ];

  const stats = computeWallSummaryStats(sample);
  assert.equal(stats.count, 3);
  assert.equal(stats.avgLovedPercent, 87);
  assert.equal(stats.avgLeastPercent, 10);
  assert.equal(stats.maxGap, 100);
  assert.equal(stats.maxGapOwner, 'Clara');

  assert.deepEqual(
    sortVerdicts(sample, 'recent').map((v) => v.userName),
    ['Yanis', 'Clara', 'Lina']
  );
  assert.deepEqual(
    sortVerdicts(sample, 'gap').map((v) => v.userName),
    ['Clara', 'Yanis', 'Lina']
  );
  assert.deepEqual(
    sortVerdicts(sample, 'name').map((v) => v.userName),
    ['Clara', 'Lina', 'Yanis']
  );

  assert.equal(filterVerdicts(sample, 'sofia').length, 1);
  assert.equal(filterVerdicts(sample, 'retard')[0].userName, 'Yanis');
  assert.equal(filterVerdicts(sample, '').length, 3);
});

test('shareCodec encodes and decodes French accents for single links, codes, and 3-person walls', () => {
  const clara = {
    id: 'id-clara-01',
    userName: 'Clara',
    createdAt: '2026-12-06T10:00:00.000Z',
    loved: { name: 'Camille', percent: 100, reason: 'Un cœur en or, toujours à l’écoute !' },
    least: { name: 'Lucas', percent: 0, reason: 'Répond jamais… trop pénible.' },
  };
  const yanis = {
    id: 'id-yanis-02',
    userName: 'Yanis',
    createdAt: '2026-12-06T11:00:00.000Z',
    loved: { name: 'Inès', percent: 86, reason: 'Fous rires garantis.' },
    least: { name: 'Théo', percent: 18, reason: 'Toujours en retard.' },
  };
  const lina = {
    id: 'id-lina-03',
    userName: 'Lina',
    createdAt: '2026-12-06T12:00:00.000Z',
    loved: { name: 'Sofia', percent: 72, reason: 'Bienveillante et sincère.' },
    least: { name: 'Hugo', percent: 0, reason: 'Cherche les histoires.' },
  };

  // Single URL + PULSE code batch paste
  const singleUrl = buildSingleShareUrl(clara, 'https://exemple.github.io/pulsation/');
  const code = encodeSingleVerdictCode(yanis);
  assert.ok(singleUrl.startsWith('https://exemple.github.io/pulsation/#add='));
  assert.ok(code.startsWith('PULSE-'));

  const batchDecoded = decodeShareInput(`${singleUrl}\n${code}`);
  assert.equal(batchDecoded.invalidCount, 0);
  assert.equal(batchDecoded.verdicts.length, 2);
  assert.equal(batchDecoded.verdicts[0].loved.reason, 'Un cœur en or, toujours à l’écoute !');
  assert.equal(batchDecoded.verdicts[1].userName, 'Yanis');

  // Full 3-person wall link
  const wallUrl = buildWallShareUrl([clara, yanis, lina], 'https://exemple.github.io/pulsation/');
  const wallDecoded = decodeShareInput(wallUrl);
  assert.equal(wallDecoded.invalidCount, 0);
  assert.equal(wallDecoded.verdicts.length, 3);

  // Merge deduplicates identical IDs
  const firstMerge = mergeVerdicts([clara], [clara, yanis, lina]);
  assert.equal(firstMerge.merged.length, 3);
  assert.equal(firstMerge.addedCount, 2);
  assert.equal(firstMerge.updatedCount, 0);

  // Rejects malformed / tampered payloads
  const bad = decodeShareInput('https://exemple.github.io/#add=not_valid_base64!!!');
  assert.equal(bad.verdicts.length, 0);
  assert.ok(bad.invalidCount >= 1);
});


