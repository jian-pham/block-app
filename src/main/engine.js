'use strict';

// The blocking loop. Every TICK_MS it decides whether blocking is on, keeps
// the hosts file in sync, and kills blocked apps while blocking is on.

const { EventEmitter } = require('node:events');
const { computeStatus } = require('./status');
const { applyHosts } = require('./blocker/hosts');
const { killBlocked } = require('./blocker/processes');
const { Cutoff, removeFirewallRule, resolveIps } = require('./blocker/cutoff');

const TICK_MS = 2000;

class Engine extends EventEmitter {
  /**
   * @param {{store: import('./config-store').ConfigStore, elevated: boolean}} opts
   */
  constructor({ store, elevated }) {
    super();
    this.store = store;
    this.elevated = elevated;
    this.appliedSitesKey = null; // null forces a hosts sync on the first tick
    this.hostsError = null;
    this.status = computeStatus(store.data, Date.now());
    this.running = false;
    this.pending = false;
    this.lastSnapshot = '';
    this.cutoff = new Cutoff();
  }

  async start() {
    // A crash or forced shutdown can leave the temporary firewall rule behind.
    if (this.elevated) await removeFirewallRule();
    this.timer = setInterval(() => this.refresh(), TICK_MS);
    return this.refresh();
  }

  /** Runs a tick now. Calls made while a tick runs are coalesced into one more tick. */
  async refresh() {
    if (this.running) {
      this.pending = true;
      return;
    }
    this.running = true;
    try {
      do {
        this.pending = false;
        await this.tick();
      } while (this.pending);
    } finally {
      this.running = false;
    }
  }

  async tick() {
    const now = Date.now();
    const cfg = this.store.data;

    if (cfg.session && cfg.session.endsAt <= now) {
      cfg.session = null;
      this.store.save();
    }

    this.status = computeStatus(cfg, now);
    await this.syncHosts(this.status.active ? cfg.sites : []);
    await this.cutoff.tick();

    if (this.status.active && cfg.apps.length > 0) {
      try {
        await killBlocked(cfg.apps);
      } catch (err) {
        console.error('[engine] app blocking failed:', err.message);
      }
    }

    const snapshot = JSON.stringify([this.status, this.hostsError]);
    if (snapshot !== this.lastSnapshot) {
      this.lastSnapshot = snapshot;
      this.emit('change');
    }
  }

  async syncHosts(sites) {
    if (!this.elevated) return;
    const key = JSON.stringify(sites);
    if (key === this.appliedSitesKey) return;
    // Collect the sites' real IPs first: applyHosts flushes the DNS cache,
    // which holds the exact addresses the browser is connected to.
    const ips = sites.length > 0 ? await resolveIps(sites) : [];
    try {
      await applyHosts(sites);
      this.appliedSitesKey = key;
      this.hostsError = null;
    } catch (err) {
      this.hostsError = err.message;
      return;
    }
    // New sites are blocked from now on: also cut what the browser already has open.
    if (sites.length > 0) await this.cutoff.start(ips);
    else await this.cutoff.stop();
  }

  /** Stops the loop and removes every website block. */
  async shutdown() {
    clearInterval(this.timer);
    if (this.elevated) {
      try { await applyHosts([]); } catch (err) { console.error('[engine] cleanup failed:', err.message); }
      await this.cutoff.stop();
    }
  }
}

module.exports = { Engine };
