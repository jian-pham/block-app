'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeSite, normalizeApp } = require('../src/main/normalize');

test('normalizeSite strips protocol, www, path, port and case', () => {
  assert.deepEqual(normalizeSite('https://www.Facebook.com/groups?x=1'), { ok: true, value: 'facebook.com' });
  assert.deepEqual(normalizeSite('youtube.com:443/shorts'), { ok: true, value: 'youtube.com' });
  assert.deepEqual(normalizeSite('  m.facebook.com  '), { ok: true, value: 'm.facebook.com' });
});

test('normalizeSite rejects things that are not domains', () => {
  for (const bad of ['', 'facebook', 'http://', 'a b.com', '-bad.com', 'localhost']) {
    assert.equal(normalizeSite(bad).ok, false, bad);
  }
});

test('normalizeApp accepts names and full paths', () => {
  assert.deepEqual(normalizeApp('Discord'), { ok: true, value: 'discord.exe' });
  assert.deepEqual(normalizeApp('"C:\\Program Files\\Steam\\steam.exe"'), { ok: true, value: 'steam.exe' });
});

test('normalizeApp refuses Windows system processes and extra protected names', () => {
  assert.deepEqual(normalizeApp('explorer.exe'), { ok: false, error: 'protected' });
  assert.deepEqual(normalizeApp('svchost'), { ok: false, error: 'protected' });
  assert.deepEqual(normalizeApp('block app.exe', ['block app.exe']), { ok: false, error: 'protected' });
  assert.deepEqual(normalizeApp(''), { ok: false, error: 'invalid' });
});
