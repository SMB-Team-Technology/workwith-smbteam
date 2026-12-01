/**
 * select-package.test.mjs — unit tests for scripts/lib/pricing.mjs,
 * scripts/select-package.mjs and scripts/reprice.mjs
 *
 * Run: node --test scripts/tests/select-package.test.mjs
 *
 * Each case is a real example from Vanessa O'Donnell's proposal-tool feedback
 * (email "Proposal Opportunities: Week of 10/19", Oct 23 2026) or from the
 * research notes it came from. HubSpot is never called (HUBSPOT_TOKEN unset).
 */

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pricePackage, resolveName, applyPricing } from '../lib/pricing.mjs';
import {
  parseMoneyText,
  parseRevenueFromNotes,
  parseTeamSizeValue,
  parseTeamSize,
  parseCallFocus,
  selectDiscussedCoaching,
  parseBookkeepingVolume,
  bookkeepingLevelFor,
  selectLawTier,
  linesFromOverride,
  selectPackage,
} from '../select-package.mjs';

delete process.env.HUBSPOT_TOKEN;
const SCRIPTS = fileURLToPath(new URL('..', import.meta.url));

// ─── Pricing: bundle rule (issue 1) ───────────────────────────────────────────

test('one product left → stand-alone price, no savings (Chase, Harold Rosbottom, Mirabella, Riggs)', () => {
  const cases = [
    ['Full Service Marketing — Starter (stand-alone)', 5697],
    ['Full Service Marketing — Dominate', 12497],
    ['Full Service Marketing — Essentials', 3797],
  ];
  for (const [name, price] of cases) {
    const r = pricePackage({ marketing: { name } });
    assert.equal(r.mode, 'standalone');
    assert.equal(r.total, price, name);
    assert.equal(r.totalSavings, 0, name);
  }
  assert.equal(pricePackage({ coaching: { name: 'Managed Operations Tier 1' } }).total, 3497);
});

test('two products → bundled prices and savings', () => {
  const r = pricePackage({ marketing: { name: 'Full Service Marketing — Starter' }, coaching: { name: 'Managed Operations Tier 1' } });
  assert.equal(r.mode, 'bundled');
  assert.equal(r.total, 4997 + 3297);
  assert.equal(r.totalSavings, (5697 - 4997) + (3497 - 3297));
});

test('AI Workforce Pro – Starter does not make a bundle (Johnson Law Group, Allied Defense)', () => {
  const johnson = pricePackage({ marketing: { name: 'Full Service Marketing — Essentials' }, law: { name: 'AI Workforce Pro – Starter', seats: 3 } });
  assert.equal(johnson.mode, 'standalone');
  assert.equal(johnson.lines.marketing.charged, 3797);
  assert.equal(johnson.total, 3797 + 3 * 350);

  const allied = pricePackage({ law: { name: 'Fractional CTO Level 1 + AI Workforce Pro – Starter (1 seat)' } });
  assert.equal(allied.mode, 'standalone');
  assert.equal(allied.total, 3797 + 350);
});

test('full AI Workforce Pro still counts toward a bundle, and keeps FCTO savings visible', () => {
  const r = pricePackage({ law: { name: 'Fractional CTO Level 1 + AI Workforce Pro (15 seats)' } });
  assert.equal(r.mode, 'bundled');
  assert.equal(r.total, 3297 + 1597 + 10 * 120);
  assert.equal(r.totalSavings, 500);
});

test('2027 sheet: Platinum and the Paid Ads / Web + SEO sub-packages are retired to the core package', () => {
  for (const [old, now, alone] of [
    ['Full Service Marketing — Platinum', 'Full Service Marketing — Dominate', 12497],
    ['Paid Ads Platinum', 'Full Service Marketing — Dominate', 12497],
    ['Paid Ads — Starter (stand-alone)', 'Full Service Marketing — Starter', 5697],
    ['Web + SEO Growth', 'Full Service Marketing — Growth', 8997],
    ['Paid Ads Essentials', 'Full Service Marketing — Essentials', 3797],
  ]) {
    const r = pricePackage({ marketing: { name: old } });
    assert.equal(r.lines.marketing.name, now, old);
    assert.equal(r.total, alone, old);
    assert.deepEqual(r.unpriced, [], old);
    assert.ok(r.notes.some(n => n.includes('is retired')), old);
  }
});

test('2027 sheet: core marketing package and setup fee prices', () => {
  for (const [tier, pkg, alone, setup] of [
    ['Essentials', 3497, 3797, 497], ['Starter', 4997, 5697, 1850],
    ['Growth', 7497, 8997, 1850], ['Dominate', 10497, 12497, 1850],
  ]) {
    const r = pricePackage({ marketing: { name: `Full Service Marketing — ${tier}` }, coaching: { name: 'Managed Operations Tier 1' } });
    assert.equal(r.lines.marketing.charged, pkg, tier);
    assert.equal(r.lines.marketing.retail, alone, tier);
    assert.deepEqual(r.setupFees.map(f => f.amount), [setup], tier);
  }
});

test('Managed Operations (Nov 2026 sheet): three tiers, stand-alone alone, package price with another product', () => {
  for (const [tier, pkg, alone] of [[1, 3297, 3497], [2, 5497, 5997], [3, 7497, 7997]]) {
    assert.equal(pricePackage({ coaching: { name: `Managed Operations Tier ${tier}` } }).total, alone);
    const r = pricePackage({ coaching: { name: `Managed Operations — Tier ${tier}` }, law: { name: 'Fractional CTO Level 1' } });
    assert.equal(r.lines.coaching.name, `Managed Operations Tier ${tier}`);
    assert.equal(r.lines.coaching.charged, pkg);
  }
  // No setup fee on the Managed Operations tab.
  assert.deepEqual(pricePackage({ coaching: { name: 'Managed Operations Tier 2' } }).setupFees, []);
});

test('retired coaching and FCOO names resolve to Managed Operations, one tier per package', () => {
  for (const [old, tier] of [['Elite Coach', 1], ['Elite Coach Plus', 1], ['Coach Essentials', 1],
    ['FCOO Advisor', 1], ['FCOO Director', 2], ['FCOO Partner', 3], ['Elite Coach + FCOO Director', 2], ["Master's Circle + FCOO Advisor", 3]]) {
    const r = pricePackage({ coaching: { name: old } });
    assert.equal(r.lines.coaching.name, `Managed Operations Tier ${tier}`, old);
    assert.ok(r.notes.some(n => /retired/.test(n)), old);
  }
  const two = pricePackage({ coaching: { name: 'Elite Coach Plus + FCOO Director + FCFO Advisor' } });
  assert.equal(two.lines.coaching.name, 'Managed Operations Tier 2 + FCFO Advisor');
  assert.equal(two.total, 5497 + 3497);
});

test('Growth Academy add-ons: one price, only with another core package, and they count toward the bundle (Stephanie)', () => {
  const r = pricePackage({ marketing: { name: 'Full Service Marketing — Growth' }, coaching: { name: 'Growth Academy' } });
  assert.equal(r.mode, 'bundled');
  assert.equal(r.lines.coaching.charged, 1497);
  assert.equal(r.total, 7497 + 1497);
  assert.equal(pricePackage({ law: { name: 'Fractional CTO Level 1' }, coaching: { name: "Growth Academy Master's Circle" } }).total, 3297 + 2497);
  const alone = pricePackage({ coaching: { name: 'Growth Academy' } });
  assert.deepEqual(alone.unpriced, ['Growth Academy']);
  // Already in the tier → dropped, not charged twice.
  const dup = pricePackage({ coaching: { name: 'Managed Operations Tier 1 + Growth Academy' } });
  assert.equal(dup.lines.coaching.name, 'Managed Operations Tier 1');
  assert.equal(dup.total, 3497);
});

test("Master's Circle means the add-on, or Tier 3 when it's part of a Managed Operations package (Lynne)", () => {
  assert.equal(pricePackage({ marketing: { name: 'Full Service Marketing — Growth' }, coaching: { name: "Master's Circle" } }).total, 7497 + 2497);
  const t3 = pricePackage({ coaching: { name: "Managed Operations Tier 3 + Master's Circle" } });
  assert.equal(t3.lines.coaching.name, 'Managed Operations Tier 3');
  assert.equal(t3.total, 7997);
  assert.equal(pricePackage({ coaching: { name: "Managed Operations Tier 1 + MC" } }).total, 3297 + 2497);
  // On its own it can't be sold — the rep is asked.
  const alone = pricePackage({ coaching: { name: "Master's Circle" } });
  assert.deepEqual(alone.unpriced, ["Growth Academy Master's Circle"]);
  assert.ok(alone.notes.some(n => /ask the rep/.test(n)));
});

test('Managed Financials (FCFO) prices and setup fees from the Nov 2026 sheet', () => {
  for (const [name, pkg, alone, setup] of [['FCFO Advisor', 3497, 3997, 1000], ['FCFO Director', 5497, 5997, 1500], ['FCFO Partner', 9997, 10997, 2000]]) {
    const a = pricePackage({ coaching: { name } });
    assert.equal(a.total, alone, name);
    assert.deepEqual(a.setupFees.map(f => [f.amount, f.waivable]), [[setup, false]], name);
    assert.equal(pricePackage({ coaching: { name: `Managed Operations Tier 1 + ${name}` } }).total, 3297 + pkg, name);
  }
  assert.equal(resolveName('FCFO Level 2')[0].product.name, 'FCFO Director');
  assert.equal(resolveName('Managed Financials Level 3')[0].product.name, 'FCFO Partner');
});

test('bookkeeping and FCFO: priced on the coaching line, setup fees never waived (Jaime), Level 4 custom', () => {
  const d = { coaching_name: 'FCFO Director + Bookkeeping Level 2', setup_fee_waived: ['Bookkeeping Level 2', 'FCFO Director'] };
  const notes = applyPricing(d);
  assert.equal(d.total_bundled, 5497 + 2997);
  assert.deepEqual(d.setup_fees.map(f => [f.product, f.charged, f.waived]), [['FCFO Director', 1500, false], ['Bookkeeping Level 2', 3500, false]]);
  assert.equal(notes.filter(n => /can't be waived/.test(n)).length, 2);
  for (const [lvl, alone, setup] of [[1, 2997, 2000], [2, 3997, 3500], [3, 4997, 5000]]) {
    const r = pricePackage({ coaching: { name: `Bookkeeping Level ${lvl}` } });
    assert.equal(r.total, alone);
    assert.equal(r.setupFees[0].amount, setup);
  }
  const l4 = pricePackage({ coaching: { name: 'Bookkeeping Level 4' }, marketing: { name: 'Full Service Marketing — Growth' } });
  assert.deepEqual(l4.unpriced, ['Bookkeeping Level 4']);
});

test('names the AI typed by hand still resolve', () => {
  for (const [raw, name] of [
    ['AI Essentials — Starter — AI Workforce Pro – Starter (1 seat)', 'AI Workforce Pro – Starter'],
    ['AI Accelerator L2 — Fractional CTO Level 2', 'Fractional CTO Level 2'],
    ['Full Service Marketing Essentials', 'Full Service Marketing — Essentials'],
    ['Web + SEO Growth (standalone)', 'Web + SEO Growth'],   // retired — resolves, then unretires
    ['Paid Ads Starter (stand-alone)', 'Paid Ads Starter'],
  ]) assert.equal(resolveName(raw)[0].product?.name, name, raw);
});

test('unknown products keep their given price and are flagged', () => {
  const r = pricePackage({ marketing: { name: 'OmniSocial AI 360 (Content – Standard + Ads – Growth bundle)', price: 3000 }, coaching: { name: 'Managed Operations Tier 1' } });
  assert.equal(r.lines.marketing.charged, 3000);
  assert.ok(r.notes.some(n => /isn't in the pricing catalog/.test(n)));
});

// ─── Revenue (issue 2) ────────────────────────────────────────────────────────

test('revenue stated in free text is read, not replaced by the HubSpot midpoint', () => {
  assert.equal(parseMoneyText('"north of $300,000" (William, 00:07:15, "I don\'t have it in front of me"'), 300_000);
  assert.equal(parseMoneyText('about $1.2 million [transcript unclear — "1.2" read as $1.2M]'), 1_200_000);
  assert.equal(parseMoneyText('"my first year I made about a hundred, and this year I\'m on track to make about 250." (00:07:27)'), 250_000);
  assert.equal(parseMoneyText('2026 YTD $2.57M at time of call; target $3.14M'), 2_570_000);
  assert.equal(parseMoneyText('about $10M projected for 2026'), 10_000_000);
  assert.equal(parseMoneyText('"1.2" (00:36:20) in answer to "what\'s the revenue currently"'), 1_200_000);
});

test('"not stated" revenue stays unknown (Mason Law, Dan Mayer)', () => {
  assert.equal(parseMoneyText('not stated for the firm. Only firm-level figure:'), null);
  const notes = '- Annual revenue (gross / case value): not stated as a figure. Closest: "we\'re not at the $700,000 mark"\n';
  assert.equal(parseRevenueFromNotes(notes), null);
});

test('the machine-read revenue line wins', () => {
  const notes = '- Revenue (annual, best estimate): $300,000\n- Annual revenue (gross / case value): $1.5M gross\n';
  assert.deepEqual(parseRevenueFromNotes(notes), { value: 300_000, source: 'research_notes' });
});

// ─── Team size (issue 4) ──────────────────────────────────────────────────────

test('team size in the wording research notes actually use', () => {
  for (const [value, n] of [
    ['15 total, 2 lawyers ("Myself and one other one")', 15],
    ['3 — Dan (attorney/owner), Shane (legal assistant)', 3],
    ['~18 employees', 18],
    ['13-person firm', 13],
    ['Solo — Andrew Ferrell', 1],
    ['Three people plus outside vendors', 3],
    ['per site, 7 attorneys + 9 support staff (incl. in-house marketing coordinator)', 16],
    ['not stated by the prospect. Rep said "I think you guys have 30 employees". Website: 7 attorneys.', 7],
    ['number not stated. Roles named: Paul (founder/owner)', null],
    ['Two owners / senior attorneys (Jacqueline Radebaugh and Jason)', null],
  ]) assert.equal(parseTeamSizeValue(value), n, value);
});

test('the machine-read team size line wins', () => {
  assert.equal(parseTeamSize('- Team size (total headcount): 15\n- Team size: 2 lawyers\n'), 15);
});

// ─── Products discussed (issues 3, 8) ─────────────────────────────────────────

test('explanation on wrapped lines is not read as products (Sweeney, Dan Mayer)', () => {
  const sweeney = '- Products discussed on call: Fractional CTO Level 1\n    (Basis: $3,797 is also the FCOO Advisor and Full Service Marketing Essentials retail price)\n';
  assert.deepEqual(parseCallFocus(sweeney).products, ['Fractional CTO Level 1']);
  const dan = '- Products discussed on call: AI Workforce Pro – Starter, Fractional CTO Level 1\n    (prospect called AI Workforce Pro "$3.50 a month")\n';
  assert.deepEqual(parseCallFocus(dan).products, ['AI Workforce Pro – Starter', 'Fractional CTO Level 1']);
});

test('"FCOO Advisor / Director / Partner" is the generic FCOO, not Partner (Glen Larson)', () => {
  const p = parseCallFocus('- Products discussed on call: FCOO Advisor / Director / Partner\n').products;
  assert.deepEqual(p, ['FCOO']);
  assert.deepEqual(parseCallFocus('- Products discussed on call: Elite Coach, bookkeeping\n').products, ['Elite Coach', 'Bookkeeping']);
});

test('coaching discussed on the call wins over the revenue default (KHK, Mason, Glen Larson)', () => {
  const notes = [];
  assert.equal(selectDiscussedCoaching(['FCFO Advisor', 'Full Service Marketing'], 700_000, notes).name, 'FCFO Advisor');
  assert.equal(selectDiscussedCoaching(['Managed Operations Tier 2'], 400_000, notes).name, 'Managed Operations Tier 2');
  // Generic Managed Operations / retired names → tier by revenue and team.
  assert.equal(selectDiscussedCoaching(['Managed Operations'], 2_570_000, notes, 15).name, 'Managed Operations Tier 3');
  assert.equal(selectDiscussedCoaching(['FCOO'], 2_570_000, notes, 6).name, 'Managed Operations Tier 2');
  assert.equal(selectDiscussedCoaching(['FCOO'], 800_000, notes, 3).name, 'Managed Operations Tier 1');
  // Master's Circle: the add-on, or Tier 3 in a Managed Operations conversation.
  assert.equal(selectDiscussedCoaching(["Master's Circle"], 500_000, notes, 3).name, "Growth Academy Master's Circle");
  assert.equal(selectDiscussedCoaching(["Master's Circle", 'Full Service Marketing'], 500_000, notes, 3).name, "Growth Academy Master's Circle");
  assert.equal(selectDiscussedCoaching(['Managed Operations', "Master's Circle"], 1_500_000, notes, 12).name, 'Managed Operations Tier 3');
  assert.equal(selectDiscussedCoaching(['Managed Operations Tier 1', "Master's Circle"], 500_000, notes, 3).name, "Managed Operations Tier 1 + Growth Academy Master's Circle");
  // A retired FCOO tier keeps its level.
  assert.equal(selectDiscussedCoaching(['FCOO Partner'], 3_200_000, notes).name, 'Managed Operations Tier 3');
  assert.equal(selectDiscussedCoaching(['Elite Coach', 'FCOO Director'], 600_000, notes).name, 'Managed Operations Tier 2');
  assert.equal(selectDiscussedCoaching(['FCFO'], 1_500_000, notes).name, 'FCFO Director');
  assert.equal(selectDiscussedCoaching(['FCFO'], 2_200_000, notes).name, 'FCFO Partner');
  assert.equal(selectDiscussedCoaching(['Fractional CTO Level 1'], 600_000, notes), null);
  assert.equal(selectDiscussedCoaching(['Elite Coach', 'Bookkeeping'], 1_500_000, notes, 3).name, 'Managed Operations Tier 1 + Bookkeeping Level 2');
  assert.equal(selectDiscussedCoaching(['Bookkeeping'], 2_500_000, notes).name, 'Bookkeeping Level 3');
  assert.equal(selectDiscussedCoaching(['Bookkeeping Level 1'], 1_500_000, notes).name, 'Bookkeeping Level 1');
  // Growth Academy: added alone, dropped when the Managed Operations tier already includes it.
  assert.equal(selectDiscussedCoaching(['Growth Academy'], 900_000, notes).name, 'Growth Academy');
  assert.equal(selectDiscussedCoaching(['Managed Operations Tier 1', 'Growth Academy'], 900_000, notes).name, 'Managed Operations Tier 1');
  assert.equal(selectDiscussedCoaching(['Managed Operations Tier 1', "Growth Academy Master's Circle"], 900_000, notes).name, "Managed Operations Tier 1 + Growth Academy Master's Circle");
});

test('Managed Operations and Growth Academy are read from call notes', () => {
  assert.deepEqual(parseCallFocus('- Products discussed on call: Managed Operations Tier 2, Growth Academy\n').products, ['Managed Operations Tier 2', 'Growth Academy']);
  assert.deepEqual(parseCallFocus("- Products discussed on call: Growth Academy Master's Circle, managed financials\n").products, ["Growth Academy Master's Circle", 'FCFO']);
});

test('bookkeeping level: transaction volume decides, revenue is the fallback guide (Jaime)', () => {
  assert.deepEqual(parseBookkeepingVolume('- Bookkeeping volume: ~180 transactions/mo; trust account: yes\n'), { transactions: 180, trust: true });
  assert.deepEqual(parseBookkeepingVolume('- Bookkeeping volume: 1,200 transactions a month; trust account: no\n'), { transactions: 1200, trust: false });
  assert.deepEqual(parseBookkeepingVolume('- Bookkeeping volume: not stated\n'), { transactions: null, trust: null });
  // Volume beats revenue both ways.
  assert.equal(bookkeepingLevelFor(3_000_000, { transactions: 90 }), 1);
  assert.equal(bookkeepingLevelFor(600_000, { transactions: 400 }), 3);
  assert.equal(bookkeepingLevelFor(600_000, { transactions: 700 }), 4);
  // No volume: revenue band, flagged for the rep.
  const notes = [];
  assert.equal(bookkeepingLevelFor(1_500_000, {}, notes), 2);
  assert.ok(notes.some(n => /confirm it with the sales rep/.test(n)));
  // A trust account needs Level 2+.
  assert.equal(bookkeepingLevelFor(600_000, { transactions: 50, trust: true }), 2);
  // Through call selection, and a named level that doesn't fit the volume is flagged.
  const n2 = [];
  assert.equal(selectDiscussedCoaching(['Bookkeeping'], 2_500_000, n2, 3, { transactions: 120 }).name, 'Bookkeeping Level 2');
  assert.equal(selectDiscussedCoaching(['Bookkeeping Level 1'], 900_000, n2, 3, { transactions: 300 }).name, 'Bookkeeping Level 1');
  assert.ok(n2.some(n => /fits Bookkeeping Level 3/.test(n)));
  assert.deepEqual(parseCallFocus('- Products discussed on call: bookkeeping\n- Bookkeeping volume: ~60 transactions/mo; trust account: not stated\n').bookkeeping, { transactions: 60, trust: null });
});

test('AI line: one FCTO level + one AIWP tier, no duplicates (Dan Mayer, Current Shift)', () => {
  const notes = [];
  const dan = selectLawTier(['AI Workforce Pro – Starter', 'AI Workforce Pro (tier not specified)', 'Fractional CTO Level 1'], 600_000, 3, notes);
  assert.equal(dan.name, 'Fractional CTO Level 1 + AI Workforce Pro – Starter');
  const cs = selectLawTier(['Fractional CTO Level 3', 'Fractional CTO Level 2', 'Fractional CTO Level 1'], 1_200_000, null, notes);
  assert.equal(cs.name, 'Fractional CTO Level 2');
});

// ─── Seller package overrides (issue 9) ───────────────────────────────────────

test('seller package text becomes package lines when every product is known', () => {
  assert.deepEqual(linesFromOverride('Managed Operations Tier 1 + AI Workforce Pro – Starter (1 user, team size unknown)', 3),
    { marketing: null, coaching: 'Managed Operations Tier 1', law: 'AI Workforce Pro – Starter', seats: 1 });
  // A retired name in an old override resolves to its replacement.
  assert.equal(linesFromOverride('Elite Coach Plus + Fractional CTO Level 1', 3).coaching, 'Managed Operations Tier 1');
  assert.equal(linesFromOverride('AI Workforce Pro – Starter (1 user, $350/mo) only — no marketing, coaching, or Fractional CTO', 3).law, 'AI Workforce Pro – Starter');
  assert.equal(linesFromOverride('FSM Starter (opt 1) + FSM Essentials (opt 2) stand-alone, $5K ad spend', 3), null);
});

// ─── End to end ───────────────────────────────────────────────────────────────

let tmp, cwd;
before(() => {
  cwd = process.cwd();
  tmp = mkdtempSync(join(tmpdir(), 'select-package-'));
  mkdirSync(join(tmp, 'triggers/audit-research'), { recursive: true });
});
after(() => {
  process.chdir(cwd);
  rmSync(tmp, { recursive: true, force: true });
});

function firm(name, notes, trigger = {}) {
  mkdirSync(join(tmp, name), { recursive: true });
  writeFileSync(join(tmp, name, `${name}_October 1, 2026_Research_Notes.txt`), notes);
  writeFileSync(join(tmp, 'triggers/audit-research', `${name}.json`), JSON.stringify(trigger));
}

test('Glen Larson end to end: team of 15, generic FCOO at $2.57M → Managed Operations Tier 3 stand-alone', async () => {
  firm('glen', [
    '- Team size: 15 total, 2 lawyers ("Myself and one other one").',
    '- Annual revenue (gross / case value): 2026 YTD $2.57M at time of call; projected $3.27M',
    '- Primary engagement: coaching/ops',
    '- Products discussed on call: FCOO Advisor / Director / Partner',
    '- Lead-gen gap stated: no — "I feel pretty confident about our systems"',
  ].join('\n'));
  process.chdir(tmp);
  const d = await selectPackage('glen');
  assert.equal(d.team_size_stated, 15);
  assert.equal(d.revenue_effective, 2_570_000);
  assert.equal(d.coaching_name, 'Managed Operations Tier 3');
  assert.equal(d.marketing_name, null);
  assert.equal(d.pricing_mode, 'standalone');
  assert.equal(d.total_bundled, 7997);
});

test('2027 sheet: a $4M marketing firm gets Dominate (Platinum retired)', async () => {
  firm('bigmkt', [
    '- Team size: 25 total.',
    '- Annual revenue (gross / case value): $4M',
    '- Primary engagement: marketing',
    '- Lead-gen gap stated: yes',
  ].join('\n'));
  process.chdir(tmp);
  const d = await selectPackage('bigmkt');
  assert.equal(d.marketing_name, 'Full Service Marketing — Dominate');
  assert.ok(d.selection_notes.some(n => n.includes('Revenue $2M+: Dominate tier.')));
});

test('unknown revenue is flagged for the seller to confirm', async () => {
  firm('mason', [
    '- Team size: number not stated. Roles named: Paul (founder/owner)',
    '- Annual revenue (gross / case value): not stated for the firm.',
    '- Primary engagement: coaching/ops',
    "- Products discussed on call: Master's Circle",
    '- Lead-gen gap stated: no',
  ].join('\n'));
  process.chdir(tmp);
  const d = await selectPackage('mason');
  assert.equal(d.needs_revenue_confirmation, true);
  // Master's Circle alone on a coaching call: the add-on can't be sold alone, so the seller is asked.
  assert.equal(d.coaching_name, "Growth Academy Master's Circle");
  assert.equal(d.needs_seller_input, true);
  assert.ok(d.selection_notes.some(n => /assumed 3/.test(n)));
});

test('a seller override in the trigger is written as the package (PPD Law), not left empty', async () => {
  firm('ppd', [
    '- Team size: 4 total — Premmal (owner/lawyer) + 3 support staff.',
    '- Annual revenue (gross / case value): ~$500k/year',
    '- Primary engagement: coaching/ops',
    '- Products discussed on call: none',
    '- Lead-gen gap stated: no',
  ].join('\n'), { package: 'Managed Operations Tier 1 + AI Workforce Pro – Starter (1 user, team size unknown)' });
  process.chdir(tmp);
  const d = await selectPackage('ppd');
  assert.equal(d.package_source, 'trigger_override');
  assert.equal(d.coaching_name, 'Managed Operations Tier 1');
  assert.equal(d.law_name, 'AI Workforce Pro – Starter');
  assert.equal(d.total_bundled, 3497 + 350);
});

test('reprice.mjs re-prices a seller-edited package and records confirmed revenue', () => {
  mkdirSync(join(tmp, 'johnson'), { recursive: true });
  writeFileSync(join(tmp, 'johnson/package_decision.json'), JSON.stringify({
    marketing_name: 'Full Service Marketing — Essentials', marketing_price_bundled: 3497, marketing_price_retail: 3797,
    coaching_name: null, law_name: 'AI Workforce Pro – Starter', law_seats: 3, law_price_bundled: 1050,
    total_bundled: 4547, total_savings: 300, needs_revenue_confirmation: true, selection_notes: [],
  }));
  const r = spawnSync(process.execPath, [join(SCRIPTS, 'reprice.mjs'), 'johnson', '--revenue', '300000'], { cwd: tmp, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const d = JSON.parse(readFileSync(join(tmp, 'johnson/package_decision.json'), 'utf8'));
  assert.equal(d.total_bundled, 3797 + 1050);
  assert.equal(d.total_savings, null);
  assert.equal(d.revenue_effective, 300_000);
  assert.equal(d.needs_revenue_confirmation, false);
});
