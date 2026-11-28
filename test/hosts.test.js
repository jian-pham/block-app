'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { renderHosts, applyHosts, MARK_START, MARK_END } = require('../src/main/blocker/hosts');
const { parseTasklistCsv } = require('../src/main/blocker/processes');

const ORIGINAL = '# Copyright Microsoft\r\n127.0.0.1 localhost\r\n';

test('renderHosts appends a marked block with www and IPv6 entries', () => {
  const out = renderHosts(ORIGINAL, ['facebook.com']);
  assert.equal(out, [
    '# Copyright Microsoft', '127.0.0.1 localhost', '', MARK_START,
    '0.0.0.0 facebook.com', ':: facebook.com', '0.0.0.0 www.facebook.com', ':: www.facebook.com',
    MARK_END, '',
  ].join('\r\n'));
});

test('renderHosts replaces an old block and removes it when empty', () => {
  const blocked = renderHosts(ORIGINAL, ['a.com']);
  const reblocked = renderHosts(blocked, ['b.com']);
  assert.ok(!reblocked.includes('a.com'));
  assert.ok(reblocked.includes('b.com'));
  assert.equal(renderHosts(reblocked, []), ORIGINAL);
});

test('renderHosts keeps user lines after an unmatched start marker', () => {
  const broken = `${ORIGINAL}${MARK_START}\r\n10.0.0.1 my-server\r\n`;
  assert.ok(renderHosts(broken, []).includes('10.0.0.1 my-server'));
});

test('applyHosts writes only when the content changes', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'block-app-')), 'hosts');
  fs.writeFileSync(file, ORIGINAL);
  assert.equal(await applyHosts(['x.com'], file), true);
  assert.equal(await applyHosts(['x.com'], file), false);
  assert.equal(await applyHosts([], file), true);
  assert.equal(fs.readFileSync(file, 'utf8'), ORIGINAL);
});

test('parseTasklistCsv reads image names and PIDs', () => {
  const out = '"System Idle Process","0","Services","0","8 K"\r\n"Discord.exe","4321","Console","1","120,000 K"\r\n';
  assert.deepEqual(parseTasklistCsv(out), [
    { name: 'system idle process', pid: 0 },
    { name: 'discord.exe', pid: 4321 },
  ]);
});
