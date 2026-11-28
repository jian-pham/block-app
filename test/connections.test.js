'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseTcpTable } = require('../src/main/blocker/connections');

test('parseTcpTable decodes network-order addresses and ports', () => {
  const buf = Buffer.alloc(4 + 24);
  buf.writeUInt32LE(1, 0);
  buf.writeUInt32LE(5, 4); // ESTABLISHED
  buf.set([192, 168, 1, 10], 8);
  buf.set([0xc3, 0x50], 12); // 50000
  buf.set([157, 240, 7, 35], 16);
  buf.set([0x01, 0xbb], 20); // 443
  buf.writeUInt32LE(1234, 24);

  const [row] = parseTcpTable(buf);
  assert.equal(row.state, 5);
  assert.equal(row.localAddr, '192.168.1.10');
  assert.equal(row.localPort, 50000);
  assert.equal(row.remoteAddr, '157.240.7.35');
  assert.equal(row.remotePort, 443);
  assert.equal(row.pid, 1234);
  assert.equal(row.raw.length, 20);
});

test('parseTcpTable stops at a truncated buffer', () => {
  const buf = Buffer.alloc(4 + 24);
  buf.writeUInt32LE(3, 0);
  assert.equal(parseTcpTable(buf).length, 1);
});
