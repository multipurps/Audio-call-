import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('both push senders delete a device whose key is out of date', () => {
  assert.match(read('api/admin.js'), /isDeadSubscription\(err\)\) \{\s+removed\+\+/);
  assert.match(read('lib/summaryPush.js'), /isDeadSubscription\(err\)\) \{\s+await supabase/);
});

test('a WhatsApp link failure is logged with a Ref and never shows a bare "Not found"', () => {
  const s = read('api/social-calling.js');
  assert.match(s, /whatsapp step failed/);
  assert.match(s, /\(Ref \$\{status\}-\$\{ref\}\)/);
  assert.match(s, /\^not found\$/i);
});
