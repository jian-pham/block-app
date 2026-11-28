// Lists and closes IPv4 TCP connections through iphlpapi.dll (called with koffi).
// Windows only offers closing for IPv4 (SetTcpEntry with DELETE_TCB), and
// only to administrators.

import koffi from 'koffi';

const AF_INET = 2;
const TCP_TABLE_OWNER_PID_ALL = 5;
const MIB_TCP_STATE_ESTAB = 5;
const MIB_TCP_STATE_DELETE_TCB = 12;
const ERROR_INSUFFICIENT_BUFFER = 122;
const ROW_SIZE = 24; // MIB_TCPROW_OWNER_PID: six DWORDs

export interface TcpRow {
  state: number;
  localAddr: string;
  localPort: number;
  remoteAddr: string;
  remotePort: number;
  pid: number;
  /** The first 20 bytes: the MIB_TCPROW that SetTcpEntry takes. */
  raw: Buffer;
}

interface IpHelper {
  GetExtendedTcpTable: (table: Buffer, size: number[], order: number, af: number, cls: number, reserved: number) => number;
  SetTcpEntry: (row: Buffer) => number;
}

let ipHelper: IpHelper | null = null;
function load(): IpHelper {
  if (ipHelper) return ipHelper;
  const lib = koffi.load('iphlpapi.dll');
  ipHelper = {
    GetExtendedTcpTable: lib.func(
      'uint32_t __stdcall GetExtendedTcpTable(_Inout_ uint8_t *table, _Inout_ uint32_t *size, int order, uint32_t af, int tableClass, uint32_t reserved)',
    ),
    SetTcpEntry: lib.func('uint32_t __stdcall SetTcpEntry(uint8_t *row)'),
  };
  return ipHelper;
}

// Addresses and ports in the table are in network byte order.
const ipAt = (buf: Buffer, off: number): string => `${buf[off]}.${buf[off + 1]}.${buf[off + 2]}.${buf[off + 3]}`;
const portAt = (buf: Buffer, off: number): number => buf[off]! * 256 + buf[off + 1]!;

/** Parses a MIB_TCPTABLE_OWNER_PID buffer. */
export function parseTcpTable(buf: Buffer): TcpRow[] {
  const count = buf.readUInt32LE(0);
  const rows: TcpRow[] = [];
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
      raw: buf.subarray(off, off + 20),
    });
  }
  return rows;
}

export function listTcp4(): TcpRow[] {
  const { GetExtendedTcpTable } = load();
  const size = [64 * 1024];
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const buf = Buffer.alloc(size[0]!);
    const rc = GetExtendedTcpTable(buf, size, 0, AF_INET, TCP_TABLE_OWNER_PID_ALL, 0);
    if (rc === 0) return parseTcpTable(buf);
    if (rc !== ERROR_INSUFFICIENT_BUFFER) throw new Error(`GetExtendedTcpTable failed: ${rc}`);
    size[0] = size[0]! + 16 * 1024; // the table can grow between calls
  }
  throw new Error('GetExtendedTcpTable: buffer kept growing');
}

/** Closes every established IPv4 TCP connection to one of the addresses. Returns how many. */
export function closeTcp4To(remoteIps: ReadonlySet<string>): number {
  if (remoteIps.size === 0) return 0;
  const { SetTcpEntry } = load();
  let closed = 0;
  for (const row of listTcp4()) {
    if (row.state !== MIB_TCP_STATE_ESTAB || !remoteIps.has(row.remoteAddr)) continue;
    const request = Buffer.from(row.raw);
    request.writeUInt32LE(MIB_TCP_STATE_DELETE_TCB, 0);
    if (SetTcpEntry(request) === 0) closed += 1;
  }
  return closed;
}
