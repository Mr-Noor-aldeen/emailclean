/* Run with: node test.js */
const assert = require('assert');
const E = require('./core.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok   ' + name);
  } catch (err) {
    console.error('FAIL ' + name);
    console.error('     ' + err.message);
    process.exitCode = 1;
  }
}

test('trims and lowercases an address', () => {
  assert.strictEqual(E.normalize('  Ana@Example.COM '), 'Ana@Example.COM');
});

test('pulls the address out of a name and angle brackets', () => {
  assert.strictEqual(E.normalize('Ana Ruiz <ana@example.com>'), 'ana@example.com');
});

test('drops a mailto prefix', () => {
  assert.strictEqual(E.normalize('mailto:ana@example.com'), 'ana@example.com');
});

test('drops a trailing comma or full stop', () => {
  assert.strictEqual(E.normalize('ana@example.com,'), 'ana@example.com');
  assert.strictEqual(E.normalize('ana@example.com.'), 'ana@example.com');
});

test('accepts an ordinary address', () => {
  assert.strictEqual(E.validate('ana@example.com').ok, true);
});

test('accepts a plus tag', () => {
  assert.strictEqual(E.validate('ana+orders@example.com').ok, true);
});

test('rejects an address with no @', () => {
  assert.strictEqual(E.validate('ana.example.com').reason, 'no @');
});

test('rejects two @ signs', () => {
  assert.strictEqual(E.validate('ana@@example.com').reason, 'more than one @');
});

test('rejects a domain with no dot', () => {
  assert.strictEqual(E.validate('ana@localhost').reason, 'domain has no dot');
});

test('rejects a space inside the address', () => {
  assert.strictEqual(E.validate('ana ruiz@example.com').reason, 'contains a space');
});

test('rejects two dots in a row', () => {
  assert.strictEqual(E.validate('ana..ruiz@example.com').reason, 'dot in the wrong place before the @');
});

test('treats a trailing dot as punctuation, not part of the domain', () => {
  assert.strictEqual(E.normalize('ana@example.com.'), 'ana@example.com');
  assert.strictEqual(E.validate('ana@example.com.').ok, true);
});

test('rejects a domain with two dots in a row', () => {
  assert.strictEqual(E.validate('ana@example..com').ok, false);
});

test('treats gmail dots as the same mailbox', () => {
  assert.strictEqual(E.dedupeKey('a.na@gmail.com'), E.dedupeKey('ana@gmail.com'));
});

test('treats a plus tag as the same mailbox', () => {
  assert.strictEqual(E.dedupeKey('ana+news@example.com'), E.dedupeKey('ana@example.com'));
});

test('does not merge different people', () => {
  assert.notStrictEqual(E.dedupeKey('ana@example.com'), E.dedupeKey('ben@example.com'));
});

test('spots a role mailbox', () => {
  assert.strictEqual(E.roleWord('info@company.com'), 'info');
  assert.strictEqual(E.roleWord('sales.uk@company.com'), 'sales');
});

test('does not call a person a role mailbox', () => {
  assert.strictEqual(E.roleWord('ana@company.com'), null);
});

test('suggests a fix for a common domain typo', () => {
  assert.strictEqual(E.typoSuggestion('ana@gmial.com'), 'ana@gmail.com');
});

test('leaves a correct domain alone', () => {
  assert.strictEqual(E.typoSuggestion('ana@gmail.com'), null);
});

test('splits a pasted block into addresses', () => {
  const list = E.splitList('ana@example.com, ben@example.com\nchiara@example.com; dan@example.com');
  assert.strictEqual(list.length, 4);
});

test('counts each outcome over a messy list', () => {
  const text = [
    'ana@example.com',
    'Ana@Example.com',
    'a.na+orders@gmail.com',
    'ana@gmail.com',
    'info@company.com',
    'broken@@example.com',
    'ben@gmial.com'
  ].join('\n');
  const result = E.analyse(text);
  assert.strictEqual(result.total, 7);
  assert.strictEqual(result.invalid.length, 1);
  assert.strictEqual(result.duplicates.length, 2);
  assert.strictEqual(result.role.length, 1);
  assert.strictEqual(result.typos.length, 1);
  assert.strictEqual(result.valid.length, 4);
});

test('keeps the first spelling when two addresses are the same mailbox', () => {
  const result = E.analyse('ana+one@example.com\nana@example.com');
  assert.deepStrictEqual(result.valid, ['ana+one@example.com']);
  assert.strictEqual(result.duplicates[0].kept, 'ana+one@example.com');
});

test('writes one address per line', () => {
  const result = E.analyse('ana@example.com\nben@example.com');
  const text = E.toCSV(result);
  assert.ok(text.startsWith('\uFEFF'));
  assert.deepStrictEqual(text.replace('\uFEFF', '').trim().split('\r\n'), ['email', 'ana@example.com', 'ben@example.com']);
});

test('explains every address it dropped', () => {
  const result = E.analyse('ana@example.com\nbroken@@example.com\nana@example.com');
  const rows = E.report(result);
  const notes = rows.map(row => row[1]).join(' | ');
  assert.ok(notes.includes('duplicate'));
  assert.ok(notes.includes('more than one @'));
});

test('flags a free mailbox', () => {
  assert.strictEqual(E.isFree('ana@gmail.com'), true);
  assert.strictEqual(E.isFree('ana@company.com'), false);
});

test('strips the invisible direction marks an address picks up from Arabic text', () => {
  assert.strictEqual(E.normalize('\u200Fali@example.com\u200F'), 'ali@example.com');
  assert.strictEqual(E.validate('\u200Fali@example.com\u200F').ok, true);
  assert.strictEqual(E.normalize('\u202Bali@example.com\u202C'), 'ali@example.com');
  assert.strictEqual(E.normalize('\u2066ali@example.com\u2069'), 'ali@example.com');
});

test('still rejects an address with a real odd character in it', () => {
  assert.strictEqual(E.validate('ali@exa mple.com').ok, false);
});

test('reads a UTF-16 file the way Excel writes one for Arabic', () => {
  const text = '\u0627\u0644\u0627\u0633\u0645';
  const bytes = new Uint8Array(2 + text.length * 2);
  bytes[0] = 0xFF; bytes[1] = 0xFE;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    bytes[2 + i * 2] = code & 0xFF;
    bytes[3 + i * 2] = code >> 8;
  }
  const out = E.decodeBytes(bytes);
  assert.strictEqual(out.encoding, 'utf-16le');
  assert.strictEqual(out.text, text);
});

test('still guesses Windows-1256 for a page of Arabic bytes', () => {
  const out = E.decodeBytes(new Uint8Array([0xE3, 0xCD, 0xE3, 0xCF]));
  assert.strictEqual(out.encoding, 'windows-1256');
  assert.strictEqual(out.text, '\u0645\u062D\u0645\u062F');
});

console.log('\n' + passed + ' checks passed');
