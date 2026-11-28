// "Cutoff window": for a short time after website blocking starts, make sure
// the browser cannot keep using connections or IP addresses it already had.
// The hosts file alone only affects new name lookups.
//
//  1. resolveIps() finds the sites' real IPs (see there for the sources).
//  2. A temporary Windows Firewall rule blocks those IPs: IPv4, IPv6, TCP and
//     UDP/QUIC. This stops reconnects to IPs still in the browser's DNS cache.
//  3. Open IPv4 TCP connections to those IPs are closed, repeatedly.
//
// The window is short on purpose: many sites share CDN IPs, so blocking by IP
// for a whole session could break unrelated sites.

import { promises as dns } from 'node:dns';
import { errorMessage, psQuote, run, runPowerShell } from '../exec.ts';
import { expandDomains } from './hosts-file.ts';
import { closeTcp4To } from './tcp-table.ts';

const WINDOW_MS = 60_000;
const RULE_NAME = 'BlockApp-Cutoff';
const MAX_IPS = 1000;
const NOT_REAL_IPS: ReadonlySet<string> = new Set(['0.0.0.0', '::', '127.0.0.1', '::1']);

/**
 * Asks Windows: its DNS cache holds the exact IPs the browser just used, and
 * Resolve-DnsName -NoHostsFile uses the same resolver as the browser. Must run
 * before the DNS cache is flushed.
 */
async function ipsFromWindows(names: readonly string[]): Promise<string[]> {
  const script = `$names = @(${names.map(psQuote).join(',')}); $ips = @();`
    + ' $ips += Get-DnsClientCache -ErrorAction SilentlyContinue'
    + ' | Where-Object { $names -contains $_.Entry -and ($_.Type -eq 1 -or $_.Type -eq 28) } | ForEach-Object { $_.Data };'
    + ' foreach ($n in $names) { $ips += Resolve-DnsName $n -NoHostsFile -QuickTimeout -ErrorAction SilentlyContinue'
    + ' | Where-Object { $_.IPAddress } | ForEach-Object { $_.IPAddress } };'
    + ' $ips | Sort-Object -Unique';
  try {
    return (await runPowerShell(script)).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

/** Asks the DNS server directly, a few times: sites rotate IPs between answers. */
async function ipsFromDns(names: readonly string[]): Promise<string[]> {
  const resolver = new dns.Resolver({ timeout: 3000, tries: 1 });
  const round = () => Promise.all(names.flatMap((name) => [
    resolver.resolve4(name).catch((): string[] => []),
    resolver.resolve6(name).catch((): string[] => []),
  ]));
  return (await Promise.all([round(), round(), round()])).flat(2);
}

/** The IPs of the given sites (and their www. variants) from every source available. */
export async function resolveIps(domains: readonly string[]): Promise<string[]> {
  const names = expandDomains(domains);
  const [fromWindows, fromDns] = await Promise.all([ipsFromWindows(names), ipsFromDns(names)]);
  const ips = new Set([...fromWindows, ...fromDns].filter((ip) => !NOT_REAL_IPS.has(ip)));
  return [...ips].slice(0, MAX_IPS);
}

async function removeFirewallRule(): Promise<void> {
  try {
    await run('netsh', ['advfirewall', 'firewall', 'delete', 'rule', `name=${RULE_NAME}`]);
  } catch {
    // "No rules match the specified criteria" is the normal case.
  }
}

async function addFirewallRule(ips: readonly string[]): Promise<void> {
  await removeFirewallRule();
  if (ips.length === 0) return;
  await run('netsh', [
    'advfirewall', 'firewall', 'add', 'rule', `name=${RULE_NAME}`,
    'dir=out', 'action=block', 'enable=yes', 'profile=any', `remoteip=${ips.join(',')}`,
  ]);
}

export class ConnectionCutoff {
  #tcp4Ips: ReadonlySet<string> = new Set(); // SetTcpEntry can only close IPv4
  #until = 0; // 0 = no window running

  /** Starts (or restarts) the window for IPs from resolveIps(). */
  async start(ips: readonly string[]): Promise<void> {
    this.#tcp4Ips = new Set(ips.filter((ip) => !ip.includes(':')));
    this.#until = Date.now() + WINDOW_MS;
    try {
      await addFirewallRule(ips);
    } catch (err) {
      console.error('[cutoff] firewall rule failed:', errorMessage(err));
    }
    this.#closeConnections();
  }

  /** Called every tick: keeps closing connections, then ends the window. */
  async tick(): Promise<void> {
    if (this.#until === 0) return;
    if (Date.now() < this.#until) this.#closeConnections();
    else await this.stop();
  }

  async stop(): Promise<void> {
    if (this.#until === 0) return;
    await this.reset();
  }

  /** Ends any window and removes the firewall rule, even one left by a crash. */
  async reset(): Promise<void> {
    this.#until = 0;
    this.#tcp4Ips = new Set();
    await removeFirewallRule();
  }

  #closeConnections(): void {
    try {
      const closed = closeTcp4To(this.#tcp4Ips);
      if (closed > 0) console.log(`[cutoff] closed ${closed} connection(s)`);
    } catch (err) {
      console.error('[cutoff] closing connections failed:', errorMessage(err));
    }
  }
}
