'use strict';
// ---- player account: credits, permanent unlock tiers and the state of the campaign. Stored in localStorage. ----
const SAVE_KEY = 'frontline1944.save.v1';
// ?debug=true unlocks every tier for this visit without touching the save
const DEBUG = new URLSearchParams(location.search).get('debug') === 'true';
const DEBUG_TIERS = { air: MAX_TIER, land: MAX_TIER, sea: MAX_TIER };
const Account = {
  data: null,
  fresh() { return { credits: 0, tiers: { air: 1, land: 1, sea: 1 }, battles: 0, wins: 0, kills: 0, campaigns: 0, camps: {} }; },
  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { d = null; }
    if (!d || !d.tiers) d = this.fresh();
    for (const k of ['air', 'land', 'sea']) d.tiers[k] = Math.max(1, Math.min(MAX_TIER, d.tiers[k] | 0));
    d.credits = Math.max(0, Math.floor(+d.credits || 0));
    // the state of the front is kept per theatre. Saves from before there were theatres start the new
    // (pushed-back) campaign but keep their credits and unlocks.
    if (!d.camps || typeof d.camps !== 'object') d.camps = {};
    delete d.owners;
    const o = d.camps[TH.id]; if (!Array.isArray(o) || o.length !== POINTS.length) d.camps[TH.id] = null;
    this.data = d; return d;
  },
  save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { } },
  // the tiers in effect: the saved ones, or all of them in debug mode
  get tiers() { return DEBUG ? DEBUG_TIERS : this.data.tiers; },
  tier(branch) { return this.tiers[branch] || 1; },
  // a vehicle is usable once its branch has reached the vehicle's tier
  has(id) { const d = DEFS[id]; return !!d && (d.domain === 'air' || (d.tier || 1) <= this.tier(d.domain)); },   // any aircraft is free to fly
  // the tiers you may deploy in: every aircraft, and the ground and sea tiers you have unlocked
  playTiers: { get air() { return MAX_TIER; }, get land() { return Account.tier('land'); }, get sea() { return Account.tier('sea'); } },
  nextPrice(branch) { const t = this.tier(branch); return t >= MAX_TIER ? 0 : TIER_PRICE[t + 1]; },
  unlock(branch) {
    const p = this.nextPrice(branch);
    if (!p || this.data.credits < p) return false;
    this.data.credits -= p; this.data.tiers[branch]++; this.save(); return true;
  },
  // battle payout: res = { credits, kills, win, owners (null = start a new campaign), campaignWon }
  reward(res) {
    const d = this.data;
    d.credits += res.credits; d.battles++; d.kills += res.kills; if (res.win) d.wins++;
    if (res.campaignWon) d.campaigns++;
    d.camps[TH.id] = res.owners; this.save();
  },
  reset() { this.data = this.fresh(); this.save(); }
};
Account.load();
if (Account.data.camps[TH.id]) POINTS.forEach((p, i) => { p.owner = Account.data.camps[TH.id][i]; });
