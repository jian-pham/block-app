'use strict';

// "Cutoff window": for a short time after website blocking starts, make sure
// the browser cannot keep using connections or IP addresses it already had.
//
//  1. Resolve the real IPs of the blocked sites. Node's dns.Resolver asks the
//     DNS server directly, so it is not fooled by our own hosts entries.
//  2. Add a temporary Windows Firewall rule that blocks those IPs (IPv4, IPv6,
//     TCP and UDP/QUIC). This stops the browser from reconnecting to an IP it
//     still has in its own DNS cache.
//  3. Repeatedly close open IPv4 TCP connections to those IPs.
//
// The window is short on purpose: many sites share CDN IPs, so blocking by IP
// for the whole session could break unrelated sites. After the window ends,
// the hosts file alone keeps the sites blocked.

const { Resolver } = require('node:dns').promises;
const { expandDomains } = require('./hosts');
const { closeTcp4To } = require('./connections');
const { run, runPowerShell, psQuote } = require('../exec');

const WINDOW_MS = 60_000;
const RULE_NAME = 'BlockApp-Cutoff';
const MAX_IPS = 1000;
const NOT_REAL_IPS = new Set(['0.0.0.0', '::', '127.0.0.1', '::1']);

// Asks Windows itself: its DNS cache holds the exact IPs the browser just
// used, and Resolve-DnsName -NoHostsFile goes through the same resolver the
// browser uses. Must run before the DNS cache is flushed.
async function windowsIps(names) {
  const script = `$names = @(${names.map(psQuote).join(',')}); $ips = @();`
    + ' $ips += Get-DnsClientCache -ErrorAction SilentlyContinue'
    + ' | Where-Object { $names -contains $_.Entry -and ($_.Type -eq 1 -or $_.Type -eq 28) } | ForEach-Object { $_.Data };'
    + ' foreach ($n in $names) { $ips += Resolve-DnsName $n -NoHostsFile -QuickTimeout -ErrorAction SilentlyContinue'
    + ' | Where-Object { $_.IPAddress } | ForEach-Object { $_.IPAddress } };'
    + ' $ips | Sort-Object -Unique';
  try {
    const out = await runPowerShell(script);
    return out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

// Asks the DNS server directly (c-ares). Sites rotate IPs between answers,
// so a few rounds catch more of the addresses a browser may hold.
async function directIps(names) {
  const resolver = new Resolver({ timeout: 3000, tries: 1 });
  const rounds = [0, 1, 2].map(() => Promise.all(names.flatMap((d) => [
    resolver.resolve4(d).catch(() => []),
    resolver.resolve6(d).catch(() => []),
  ])));
  return (await Promise.all(rounds)).flat(2);
}

/** Collects the IPs of the blocked sites from every source available. */
async function resolveIps(domains) {
  const names = expandDomains(domains);
  const [fromWindows, fromDns] = await Promise.all([windowsIps(names), directIps(names)]);
  const ips = new Set([...fromWindows, ...fromDns].filter((ip) => !NOT_REAL_IPS.has(ip)));
  return [...ips].slice(0, MAX_IPS);
}

async function removeFirewallRule() {
  try {
    await run('netsh', ['advfirewall', 'firewall', 'delete', 'rule', `name=${RULE_NAME}`]);
  } catch {
    // "No rules match the specified criteria" is the normal case.
  }
}

async function addFirewallRule(ips) {
  await removeFirewallRule();
  if (ips.length === 0) return;
  await run('netsh', [
    'advfirewall', 'firewall', 'add', 'rule', `name=${RULE_NAME}`,
    'dir=out', 'action=block', 'enable=yes', 'profile=any', `remoteip=${ips.join(',')}`,
  ]);
}

class Cutoff {
  constructor() {
    this.tcp4Ips = new Set(); // SetTcpEntry can only close IPv4 connections
    this.until = 0; // 0 = no window running
  }

  /** Starts (or restarts) the window for IPs collected by resolveIps(). */
  async start(ips) {
    this.tcp4Ips = new Set(ips.filter((ip) => !ip.includes(':')));
    this.until = Date.now() + WINDOW_MS;
    try {
      await addFirewallRule(ips);
    } catch (err) {
      console.error('[cutoff] firewall rule failed:', err.message);
    }
    this.closeConnections();
  }

  /** Called every engine tick: keeps closing connections, then ends the window. */
  async tick() {
    if (this.until === 0) return;
    if (Date.now() < this.until) this.closeConnections();
    else await this.stop();
  }

  closeConnections() {
    try {
      const closed = closeTcp4To(this.tcp4Ips);
      if (closed > 0) console.log(`[cutoff] closed ${closed} connection(s)`);
    } catch (err) {
      console.error('[cutoff] closing connections failed:', err.message);
    }
  }

  async stop() {
    if (this.until === 0) return;
    this.until = 0;
    this.tcp4Ips = new Set();
    await removeFirewallRule();
  }
}

module.exports = { Cutoff, resolveIps, removeFirewallRule };
