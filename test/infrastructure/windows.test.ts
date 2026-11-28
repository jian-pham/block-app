import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { defaultConfig } from '../../src/main/domain/config.ts';
import { JsonConfigRepository } from '../../src/main/infrastructure/json-config-repository.ts';
import { applyHosts, MARK_END, MARK_START, renderHosts } from '../../src/main/infrastructure/windows/hosts-file.ts';
import { parseTasklistCsv } from '../../src/main/infrastructure/windows/tasklist-app-blocker.ts';
import { parseTcpTable } from '../../src/main/infrastructure/windows/tcp-table.ts';

const ORIGINAL = '# Copyright Microsoft\r\n127.0.0.1 localhost\r\n';
const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'block-app-'));

test('renderHosts appends a marked block with www and IPv6 entries', () => {
  assert.equal(renderHosts(ORIGINAL, ['facebook.com']), [
    '# Copyright Microsoft', '127.0.0.1 localhost', '', MARK_START,
    '0.0.0.0 facebook.com', ':: facebook.com', '0.0.0.0 www.facebook.com', ':: www.facebook.com',
    MARK_END, '',
  ].join('\r\n'));
});

test('renderHosts replaces an old block, removes it when empty, and keeps user lines', () => {
  const reblocked = renderHosts(renderHosts(ORIGINAL, ['a.com']), ['b.com']);
  assert.ok(!reblocked.includes('a.com'));
  assert.ok(reblocked.includes('b.com'));
  assert.equal(renderHosts(reblocked, []), ORIGINAL);

  const unmatched = `${ORIGINAL}${MARK_START}\r\n10.0.0.1 my-server\r\n`;
  assert.ok(renderHosts(unmatched, []).includes('10.0.0.1 my-server'));
});

test('applyHosts writes only when the content changes', async () => {
  const file = path.join(tempDir(), 'hosts');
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

test('parseTcpTable decodes network-order addresses and ports, and stops at a truncated buffer', () => {
  const buf = Buffer.alloc(4 + 24);
  buf.writeUInt32LE(3, 0); // claims 3 rows, holds 1
  buf.writeUInt32LE(5, 4);
  buf.set([192, 168, 1, 10], 8);
  buf.set([0xc3, 0x50], 12);
  buf.set([157, 240, 7, 35], 16);
  buf.set([0x01, 0xbb], 20);
  buf.writeUInt32LE(1234, 24);

  const rows = parseTcpTable(buf);
  assert.equal(rows.length, 1);
  const { raw, ...row } = rows[0]!;
  assert.deepEqual(row, {
    state: 5, localAddr: '192.168.1.10', localPort: 50000, remoteAddr: '157.240.7.35', remotePort: 443, pid: 1234,
  });
  assert.equal(raw.length, 20);
});

test('JsonConfigRepository round-trips and sets aside a corrupt file', () => {
  const dir = tempDir();
  const file = path.join(dir, 'config.json');
  const repository = new JsonConfigRepository(file);

  assert.deepEqual(repository.load(), defaultConfig());
  repository.save({ ...defaultConfig(), sites: ['reddit.com'] });
  assert.deepEqual(new JsonConfigRepository(file).load().sites, ['reddit.com']);

  fs.writeFileSync(file, '{ not json');
  assert.deepEqual(new JsonConfigRepository(file).load(), defaultConfig());
  assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('config.json.corrupt-')));
});
