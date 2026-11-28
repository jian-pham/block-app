'use strict';

// Cuts TCP connections that a browser already has open to a blocked site.
// The hosts file only affects new name lookups; an open connection keeps
// working until it closes, so it has to be torn down explicitly.
//
// Windows only offers this for IPv4 TCP (SetTcpEntry with DELETE_TCB, which
// needs administrator rights). IPv6 and QUIC (UDP) are covered by the
// temporary firewall rule in firewall.js instead.

const koffi = require('koffi');

const AF_INET = 2;
const TCP_TABLE_OWNER_PID_ALL = 5;
const MIB_TCP_STATE_ESTAB = 5;
const MIB_TCP_STATE_DELETE_TCB = 12;
const ERROR_INSUFFICIENT_BUFFER = 122;
const ROW_SIZE = 24; // MIB_TCPROW_OWNER_PID: six DWORDs

let api = null;
function load() {
  if (api) return api;
  const lib = koffi.load('iphlpapi.dll');
  api = {
    GetExtendedTcpTable: lib.func(
      'uint32_t __stdcall GetExtendedTcpTable(_Inout_ uint8_t *table, _Inout_ uint32_t *size, int order, uint32_t af, int tableClass, uint32_t reserved)',
    ),
    SetTcpEntry: lib.func('uint32_t __stdcall SetTcpEntry(uint8_t *row)'),
  };
  return api;
}

// Addresses and ports in the table are stored in network byte order.
const ipAt = (buf, off) => `${buf[off]}.${buf[off + 1]}.${buf[off + 2]}.${buf[off + 3]}`;
const portAt = (buf, off) => buf[off] * 256 + buf[off + 1];

/** Parses a MIB_TCPTABLE_OWNER_PID buffer. Exported for tests. */
function parseTcpTable(buf) {
  const count = buf.readUInt32LE(0);
  const rows = [];
  for (let i = 0; i < count; i += 1) {
    const off = 4 + i * ROW_SIZE;
    if (off + ROW_SIZE > buf.length) break;
    rows.push({
      state: buf.readUInt32LE(off),
      localAddr: ipAt(buf, off + 4),
      localPort: portAt(buf, off + 8),
      remoteAddr: ipAt(buf, off + 12),
      remotePort: portAt(buf, off + 16),
      pid: buf.readUInt32LE(off + 20),
      raw: buf.subarray(off, off + 20), // the MIB_TCPROW part SetTcpEntry wants
    });
  }
  return rows;
}

/** Lists every IPv4 TCP connection on the machine. */
function listTcp4() {
  const { GetExtendedTcpTable } = load();
  let size = [64 * 1024];
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const buf = Buffer.alloc(size[0]);
    const rc = GetExtendedTcpTable(buf, size, 0, AF_INET, TCP_TABLE_OWNER_PID_ALL, 0);
    if (rc === 0) return parseTcpTable(buf);
    if (rc !== ERROR_INSUFFICIENT_BUFFER) throw new Error(`GetExtendedTcpTable failed: ${rc}`);
    size = [size[0] + 16 * 1024]; // the table can grow between calls
  }
  throw new Error('GetExtendedTcpTable: buffer kept growing');
}

/**
 * Closes every established IPv4 TCP connection to one of the given addresses.
 * @param {Set<string>} remoteIps
 * @returns {number} how many connections were closed
 */
function closeTcp4To(remoteIps) {
  if (remoteIps.size === 0) return 0;
  const { SetTcpEntry } = load();
  let closed = 0;
  for (const row of listTcp4()) {
    if (row.state !== MIB_TCP_STATE_ESTAB || !remoteIps.has(row.remoteAddr)) continue;
    const req = Buffer.from(row.raw);
    req.writeUInt32LE(MIB_TCP_STATE_DELETE_TCB, 0);
    if (SetTcpEntry(req) === 0) closed += 1;
  }
  return closed;
}

module.exports = { closeTcp4To, parseTcpTable };
