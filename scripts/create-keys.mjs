import { randomInt } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { validateParticipants } from '../server/records.ts';
const argument = name => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1]; };
const condition = argument('--condition');
const count = Number(argument('--count') ?? '1');
if (!['reactive', 'proactive'].includes(condition) || !Number.isInteger(count) || count < 1 || count > 1000) {
  console.error('Usage: npm run keys -- --condition reactive|proactive --count 10'); process.exit(1);
}
let mapping = [];
try { mapping = validateParticipants(JSON.parse(await readFile('participants.local.json', 'utf8'))); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (mapping.length + count > 2000) throw new Error('The participant mapping supports at most 2000 keys.');
const keys = new Set(mapping.map(p => p.key));
const rows = ['participant_key,condition'];
for (let i = 0; i < count; i++) {
  let key;
  do { key = String(randomInt(100000)).padStart(5, '0'); } while (keys.has(key));
  keys.add(key);
  mapping.push({ key, condition });
  rows.push(`${key},${condition}`);
}
await writeFile('participants.local.json', JSON.stringify(mapping, null, 2));
const output = `participant-keys-${condition}-${Date.now()}.csv`;
await writeFile(output, rows.join('\n') + '\n');
console.log(`Created ${count} keys in ${output}. Keep this private. Hosted: import participants.local.json at /admin. Local: restart the API server to load the updated mapping.`);
