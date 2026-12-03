import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { resolve, join, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { validateParticipants } from '../server/records.ts';

test('key generation appends unique five-digit keys for both conditions and stores keys directly', async () => {
  const root = resolve('test-results'); await mkdir(root, { recursive: true });
  const directory = await mkdtemp(join(root, 'keys-'));
  try {
    for (const condition of ['reactive', 'proactive']) {
      execFileSync(process.execPath, [resolve('scripts/create-keys.mjs'), '--condition', condition, '--count', '500'], { cwd: directory });
    }
    const mapping = JSON.parse(await readFile(join(directory, 'participants.local.json'), 'utf8'));
    assert.equal(mapping.length, 1000); assert.equal(new Set(mapping.map((p: any) => p.key)).size, 1000);
    for (const filename of (await readdir(directory)).filter(name => name.endsWith('.csv'))) {
      const rows = (await readFile(join(directory, filename), 'utf8')).trim().split('\n').slice(1);
      assert.equal(rows.length, 500);
      for (const row of rows) {
        const [key, condition] = row.split(',');
        assert.match(key, /^[0-9]{5}$/);
        const record = mapping.find((p: any) => p.key === key);
        assert.equal(record.condition, condition);
        assert.deepEqual(Object.keys(record).sort(), ['condition', 'key']);
      }
    }
  } finally {
    // Verify the absolute target remains inside the isolated test fixture before recursive cleanup.
    assert.ok(resolve(directory).startsWith(root + sep));
    await rm(directory, { recursive: true });
  }
});

test('participant mappings preserve leading zeros and reject malformed, duplicate and legacy entries', () => {
  const entry = { key: '00427', condition: 'reactive' };
  assert.deepEqual(validateParticipants([entry]), [entry]);
  for (const data of [
    [{ ...entry, key: 427 }], [{ ...entry, key: '427' }], [{ ...entry, key: '000427' }],
    [{ ...entry, key: 'ABCDE' }], [{ ...entry, condition: 'other' }], [entry, entry],
    [{ ...entry, participantId: 'obsolete' }], [{ keyHash: 'a'.repeat(64), participantId: 'obsolete', condition: 'reactive' }],
  ]) assert.throws(() => validateParticipants(data), /Invalid or duplicate/);
});
