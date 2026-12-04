/**
 * check-proposal-bookings.mjs
 *
 * Runs on a schedule via audit-scheduler.yml. Detects proposal-ready contacts
 * via two complementary signals and writes trigger JSONs to
 * triggers/audit-research/ so the audit-pipeline.yml workflow fires.
 *
 * Signal 1 — Deal stage: deals moved to "Proposal Scheduled" stages
 *   (34633617 or 34633618) within the last LOOKBACK_DAYS days.
 *
 * Signal 2 — Meeting booking: HubSpot Meeting objects whose title contains
 *   "Proposal Review" (e.g. "SMB Team | Proposal Review Meeting | Jane Doe",
 *   "Jane Doe & Dan Bryant | SMB Team Proposal Review Meeting") BOOKED (created)
 *   within the last LOOKBACK_DAYS days. Booking time, not start time: many
 *   meetings starting this week were booked weeks ago, before this pipeline
 *   existed for them. Canceled meetings are skipped.
 *
 * This is the safety net behind the Slack bot (slack-bot/server.js), which
 * starts audits from the HubSpot booking alerts. It runs hourly, so it must
 * never start a firm twice: a booking is skipped when any trigger written in
 * the last DEDUPE_DAYS days has the same HubSpot contact, deal, or firm
 * domain — whatever friendly name that trigger used — and when it is less
 * than SETTLE_MINUTES old, so the Slack path gets to handle it first.
 *
 * Required secrets:
 *   HUBSPOT_TOKEN   — HubSpot private app token (Settings → Integrations → Private Apps)
 *   FATHOM_API_KEY  — Fathom API key (fathom.video → Settings → API)
 *
 * Optional:
 *   LOOKBACK_DAYS   — How many days back to look for signals (default: 2)
 *   DRY_RUN         — "true": log what would be triggered, write nothing
 */

import { readFileSync, readdirSync, existsSync, mkdirSync } from 'fs';
import { getFathomTranscriptResult, mergeTrigger, writeTriggerAtomic } from './lib/fathom.mjs';

const HUBSPOT_TOKEN  = process.env.HUBSPOT_TOKEN;
const FATHOM_API_KEY = process.env.FATHOM_API_KEY;
const LOOKBACK_DAYS  = parseInt(process.env.LOOKBACK_DAYS || '2', 10);
const DRY_RUN        = process.env.DRY_RUN === 'true';
const DEDUPE_DAYS    = 14;
const SETTLE_MINUTES = 30;
const TRIGGER_DIR    = 'triggers/audit-research';

// Deal stage IDs that indicate a proposal should be generated.
// 34633617 (40%) = "Proposal Scheduled"
// 34633618 (50%) = next stage — reps sometimes land here directly
const PROPOSAL_STAGES = ['34633617', '34633618'];

if (!HUBSPOT_TOKEN) {
  console.error('ERROR: HUBSPOT_TOKEN secret is not set.');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

/** Convert "Conroy Scott LLP" → "conroy-scott" */
function toFriendlyName(firmName) {
  return firmName
    .toLowerCase()
    .replace(/\b(llp|llc|pc|pllc|ltd|inc|co\.?|law\s+group|law\s+firm|attorneys?|counselors?)\b/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .trim();
}

/** Format a Date as "May 15, 2026" */
function formatDate(date) {
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

// ---------------------------------------------------------------------------
// Duplicate check — has this firm already been started?
// ---------------------------------------------------------------------------

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'aol.com',
  'live.com', 'msn.com', 'me.com', 'comcast.net', 'hushmail.com', 'protonmail.com',
]);

/** "https://www.Foo.com/bar" or "jane@foo.com" → "foo.com"; free mail → null */
function firmDomain(value) {
  if (!value || typeof value !== 'string') return null;
  let host = value.trim().toLowerCase();
  if (host.includes('@')) host = host.split('@').pop();
  host = host.replace(/^[a-z]+:\/\//, '').split(/[/?#:]/)[0].replace(/^www\./, '');
  if (!host.includes('.') || FREE_EMAIL_DOMAINS.has(host)) return null;
  return host;
}

/**
 * Index every trigger written in the last DEDUPE_DAYS days by HubSpot contact
 * ID, deal ID and firm domain. Triggers are written by the Slack path, by
 * hand and by this script, and each may name the same firm differently, so
 * the friendly name alone can't be trusted to spot a duplicate.
 */
function loadRecentTriggers() {
  const cutoff = new Date(Date.now() - DEDUPE_DAYS * 86_400_000).toISOString().slice(0, 10);
  const index = new Map(); // key → trigger file name
  if (!existsSync(TRIGGER_DIR)) return index;
  for (const name of readdirSync(TRIGGER_DIR)) {
    if (!name.endsWith('.json')) continue;
    let t;
    try { t = JSON.parse(readFileSync(`${TRIGGER_DIR}/${name}`, 'utf8')); } catch { continue; }
    if (!t._triggered_date || t._triggered_date < cutoff) continue;
    const keys = [
      t.hubspot_contact_id && `contact:${t.hubspot_contact_id}`,
      t.deal_id            && `deal:${t.deal_id}`,
      ...[t.company_domain, t.url, t.contact_email].map(firmDomain).filter(Boolean).map(d => `domain:${d}`),
    ].filter(Boolean);
    for (const k of keys) index.set(k, name);
  }
  return index;
}

/** Return the trigger file that already covers this booking, or null. */
function findExistingTrigger(index, { contactId, dealId, email, website }) {
  const keys = [
    contactId && `contact:${contactId}`,
    dealId    && `deal:${dealId}`,
    ...[website, email].map(firmDomain).filter(Boolean).map(d => `domain:${d}`),
  ].filter(Boolean);
  for (const k of keys) if (index.has(k)) return { file: index.get(k), key: k };
  return null;
}

function rememberTrigger(index, name, { contactId, dealId, email, website }) {
  if (contactId) index.set(`contact:${contactId}`, name);
  if (dealId)    index.set(`deal:${dealId}`, name);
  for (const d of [website, email].map(firmDomain).filter(Boolean)) index.set(`domain:${d}`, name);
}

// ---------------------------------------------------------------------------
// HubSpot
// ---------------------------------------------------------------------------

/**
 * Find deals that have been moved to a proposal stage within the last
 * LOOKBACK_DAYS days. Uses OR logic across both proposal stage IDs so deals
 * landing in either stage are captured.
 */
async function findProposalBookings() {
  const nowMs      = Date.now();
  const lookbackMs = nowMs - LOOKBACK_DAYS * 24 * 60 * 60 * 1000;

  // One filterGroup per stage (OR logic between groups), each ANDed with the time window
  const deals = [];
  let after;
  do {
    const body = {
      filterGroups: PROPOSAL_STAGES.map(stageId => ({
        filters: [
          { propertyName: 'dealstage',           operator: 'EQ',  value: stageId },
          { propertyName: 'hs_lastmodifieddate',  operator: 'GTE', value: String(lookbackMs) },
        ],
      })),
      properties: [
        'dealname', 'dealstage', 'pipeline', 'hubspot_owner_id',
        'hs_lastmodifieddate', 'hs_v2_date_entered_current_stage',
      ],
      sorts: [{ propertyName: 'hs_lastmodifieddate', direction: 'ASCENDING' }],
      limit: 100,
      ...(after ? { after } : {}),
    };

    const res = await fetch('https://api.hubapi.com/crm/v3/objects/deals/search', {
      method:  'POST',
      headers: {
        'Authorization': `Bearer ${HUBSPOT_TOKEN}`,
        'Content-Type':  'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`HubSpot deals/search failed: ${res.status} ${await res.text()}`);
    }

    const data = await res.json();
    deals.push(...(data.results || []));
    after = data.paging?.next?.after;
  } while (after);
  return deals;
}

/**
 * Return the primary contact associated with a deal, or null if none.
 * Picks the first contact in the associations list.
 */
async function getPrimaryContact(dealId) {
  const res = await fetch(
    `https://api.hubapi.com/crm/v3/objects/deals/${dealId}/associations/contacts`,
    { headers: { 'Authorization': `Bearer ${HUBSPOT_TOKEN}` } }
  );
  if (!res.ok) return null;

  const data    = await res.json();
  const results = data.results || [];
  if (!results.length) return null;

  const contactId = results[0].id;
  const cRes = await fetch(
    `https://api.hubapi.com/crm/v3/objects/contacts/${contactId}?properties=firstname,lastname,email,company,website`,
    { headers: { 'Authorization': `Bearer ${HUBSPOT_TOKEN}` } }
  );
  if (!cRes.ok) return null;
  const contact = await cRes.json();
  return { id: contactId, ...contact.properties };
}

/** Resolve a HubSpot owner ID to { name, email }. */
async function getOwnerDetails(ownerId) {
  if (!ownerId) return { name: 'Sales Rep', email: '' };
  const res = await fetch(`https://api.hubapi.com/crm/v3/owners/${ownerId}`, {
    headers: { 'Authorization': `Bearer ${HUBSPOT_TOKEN}` },
  });
  if (!res.ok) return { name: 'Sales Rep', email: '' };
  const data = await res.json();
  return {
    name:  `${data.firstName || ''} ${data.lastName || ''}`.trim() || 'Sales Rep',
    email: data.email || '',
  };
}

// ---------------------------------------------------------------------------
// Fathom
// ---------------------------------------------------------------------------

function lookupTranscript(email, contactName) {
  return getFathomTranscriptResult(email, contactName, FATHOM_API_KEY);
}

// ---------------------------------------------------------------------------
// HubSpot Meetings (Signal 2)
// ---------------------------------------------------------------------------

const PROPOSAL_MEETING_TITLE = /proposal\s+review/i;
const CANCELED_TITLE         = /^\s*cancel+ed\b/i;

/**
 * Find HubSpot Meeting objects whose title contains "Proposal Review" that
 * were booked (created) within the last LOOKBACK_DAYS days, skipping canceled
 * ones. HubSpot search can only match whole words, so it narrows to titles
 * with "proposal" and the phrase is checked here.
 */
async function findProposalMeetings() {
  const lookbackMs = Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000;
  const meetings = [];
  let after;

  do {
    const body = {
      filterGroups: [{
        filters: [
          { propertyName: 'hs_meeting_title', operator: 'CONTAINS_TOKEN', value: 'proposal' },
          { propertyName: 'hs_createdate',    operator: 'GTE',            value: String(lookbackMs) },
        ],
      }],
      properties: [
        'hs_meeting_title', 'hs_meeting_start_time', 'hubspot_owner_id',
        'hs_createdate', 'hs_lastmodifieddate',
      ],
      sorts: [{ propertyName: 'hs_createdate', direction: 'ASCENDING' }],
      limit: 100,
      ...(after ? { after } : {}),
    };

    const res = await fetch('https://api.hubapi.com/crm/v3/objects/meetings/search', {
      method:  'POST',
      headers: {
        'Authorization': `Bearer ${HUBSPOT_TOKEN}`,
        'Content-Type':  'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      console.warn(`HubSpot meetings/search failed: ${res.status} ${await res.text()} — skipping meeting signal.`);
      return meetings;
    }

    const data = await res.json();
    meetings.push(...(data.results || []));
    after = data.paging?.next?.after;
  } while (after);

  const matching = meetings.filter(m => {
    const title = m.properties?.hs_meeting_title || '';
    return PROPOSAL_MEETING_TITLE.test(title) && !CANCELED_TITLE.test(title);
  });
  console.log(`HubSpot returned ${matching.length} "Proposal Review" meeting(s) booked in the last ${LOOKBACK_DAYS} days.\n`);
  return matching;
}

/**
 * Return the primary contact associated with a meeting, or null if none.
 */
async function getContactFromMeeting(meetingId) {
  const res = await fetch(
    `https://api.hubapi.com/crm/v3/objects/meetings/${meetingId}/associations/contacts`,
    { headers: { 'Authorization': `Bearer ${HUBSPOT_TOKEN}` } }
  );
  if (!res.ok) return null;

  const data    = await res.json();
  const results = data.results || [];
  if (!results.length) return null;

  const contactId = results[0].id;
  const cRes = await fetch(
    `https://api.hubapi.com/crm/v3/objects/contacts/${contactId}?properties=firstname,lastname,email,company,website`,
    { headers: { 'Authorization': `Bearer ${HUBSPOT_TOKEN}` } }
  );
  if (!cRes.ok) return null;
  const contact = await cRes.json();
  return { id: contactId, ...contact.properties };
}

/**
 * Return the primary deal associated with a contact, or null if none.
 * Used to get deal_id and hubspot_owner_id for meeting-triggered firms.
 */
async function getDealFromContact(contactId) {
  const res = await fetch(
    `https://api.hubapi.com/crm/v3/objects/contacts/${contactId}/associations/deals`,
    { headers: { 'Authorization': `Bearer ${HUBSPOT_TOKEN}` } }
  );
  if (!res.ok) return null;

  const data    = await res.json();
  const results = data.results || [];
  if (!results.length) return null;

  const dealId = results[0].id;
  const dRes = await fetch(
    `https://api.hubapi.com/crm/v3/objects/deals/${dealId}?properties=dealname,hubspot_owner_id,hs_lastmodifieddate`,
    { headers: { 'Authorization': `Bearer ${HUBSPOT_TOKEN}` } }
  );
  if (!dRes.ok) return null;
  const deal = await dRes.json();
  return { id: dealId, ...deal.properties };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

/** Minutes since an ISO/epoch-ms timestamp, or Infinity if unknown. */
function minutesSince(ts) {
  if (!ts) return Infinity;
  const ms = /^\d+$/.test(String(ts)) ? Number(ts) : Date.parse(ts);
  return Number.isNaN(ms) ? Infinity : (Date.now() - ms) / 60_000;
}

/**
 * Write (or, in DRY_RUN, just report) the trigger for one booking, unless the
 * firm was already started or the booking is too fresh. Returns true if a
 * trigger was written.
 */
async function handleBooking(index, b) {
  const { label, firmName, contact, dealId, ownerId, bookedAt, proposalCallDate } = b;
  const ids = {
    contactId: contact?.id || null,
    dealId:    dealId || null,
    email:     contact?.email || '',
    website:   contact?.website || '',
  };

  console.log(`Processing ${label} → ${firmName}`);

  const age = minutesSince(bookedAt);
  if (age < SETTLE_MINUTES) {
    console.log(`  Booked ${Math.round(age)} min ago — leaving it to the Slack alert for now; the next run will check again.\n`);
    return false;
  }

  const dup = findExistingTrigger(index, ids);
  if (dup) {
    console.log(`  Already started: ${TRIGGER_DIR}/${dup.file} (matched ${dup.key}) — skipping.\n`);
    return false;
  }

  const friendlyName = toFriendlyName(firmName);
  const triggerPath  = `${TRIGGER_DIR}/${friendlyName}.json`;

  let existing = null;
  if (existsSync(triggerPath)) {
    try {
      existing = JSON.parse(readFileSync(triggerPath, 'utf8'));
    } catch (err) {
      console.warn(`  Malformed trigger ${triggerPath} — skipping overwrite (${err.message}).\n`);
      return false;
    }
  }

  if (DRY_RUN) {
    console.log(`  DRY RUN — would write ${triggerPath}${existing ? ' (re-run of an older trigger)' : ''}.\n`);
    rememberTrigger(index, `${friendlyName}.json`, ids);
    return true;
  }

  const dealOwner    = await getOwnerDetails(ownerId);
  const contactEmail = contact?.email || '';
  const contactName  = contact
    ? `${contact.firstname || ''} ${contact.lastname || ''}`.trim() || firmName
    : firmName;
  const lookup       = await lookupTranscript(contactEmail, contactName);

  const triggerData = mergeTrigger(existing, {
    firm_name:          firmName,
    friendly_name:      friendlyName,
    url:                contact?.website || '',
    sales_rep:          dealOwner.name,
    sales_rep_email:    dealOwner.email,
    date:               formatDate(new Date()),
    hubspot_contact_id: contact?.id || null,
    contact_email:      contactEmail,
    deal_id:            dealId || null,
    ...(proposalCallDate ? { proposal_call_date: proposalCallDate } : {}),
    trigger_source:     'audit-scheduler (HubSpot check — the Slack alert did not start this one)',
    _triggered_date:    new Date().toISOString().slice(0, 10),
    ...(existing ? { _run: (existing._run || 1) + 1 } : {}),
  }, lookup);

  writeTriggerAtomic(triggerPath, triggerData);
  console.log(`  Wrote trigger: ${triggerPath}\n`);
  rememberTrigger(index, `${friendlyName}.json`, ids);
  return true;
}

async function main() {
  console.log(`\n=== Audit Scheduler${DRY_RUN ? ' (DRY RUN)' : ''}: proposal bookings in the last ${LOOKBACK_DAYS} days ===\n`);
  mkdirSync(TRIGGER_DIR, { recursive: true });

  const index     = loadRecentTriggers();
  const lookbackMs = Date.now() - LOOKBACK_DAYS * 86_400_000;
  let triggered   = 0;

  // --- Signal 1: deal moved to a Proposal Scheduled stage ---
  // The pipeline's HubSpot token may lack deal read scopes (12/4: it does);
  // the meeting check below doesn't need them, so don't let this stop it.
  let deals = [];
  try {
    deals = await findProposalBookings();
    console.log(`HubSpot returned ${deals.length} recently modified deal(s) in a Proposal Scheduled stage.\n`);
  } catch (err) {
    console.warn(`::warning::Deal-stage check skipped — ${err.message.slice(0, 200)}\n`);
  }

  for (const deal of deals) {
    const p = deal.properties;
    // hs_lastmodifieddate changes on any edit; only a recent stage entry is a new booking.
    const entered = p.hs_v2_date_entered_current_stage;
    if (!entered || Date.parse(entered) < lookbackMs) continue;

    const dealName = p.dealname || '';
    const contact  = await getPrimaryContact(deal.id);
    const firmName = contact?.company
      || dealName.replace(/\s*\(.*?\)\s*$/, '').replace(/\s*-\s*New Deal\s*$/i, '').trim()
      || dealName;

    if (await handleBooking(index, {
      label:    `deal "${dealName}" (entered stage ${entered})`,
      firmName, contact,
      dealId:   deal.id,
      ownerId:  p.hubspot_owner_id,
      bookedAt: entered,
    })) triggered++;
  }

  // --- Signal 2: "Proposal Review" meeting booked ---
  console.log('\n=== Checking for "Proposal Review" meeting bookings ===\n');
  const meetings = await findProposalMeetings();

  for (const meeting of meetings) {
    const mp = meeting.properties;
    const contact = await getContactFromMeeting(meeting.id);
    if (!contact) {
      console.log(`Meeting ${meeting.id} "${mp.hs_meeting_title}": no associated contact — skipping.\n`);
      continue;
    }
    const deal     = await getDealFromContact(contact.id);
    const firmName = contact.company
      || `${contact.firstname || ''} ${contact.lastname || ''}`.trim()
      || `Meeting ${meeting.id}`;

    if (await handleBooking(index, {
      label:    `meeting "${mp.hs_meeting_title}" (booked ${mp.hs_createdate})`,
      firmName, contact,
      dealId:   deal?.id || null,
      ownerId:  deal?.hubspot_owner_id || mp.hubspot_owner_id || null,
      bookedAt: mp.hs_createdate,
      proposalCallDate: mp.hs_meeting_start_time ? new Date(mp.hs_meeting_start_time).toISOString() : null,
    })) triggered++;
  }

  console.log(`\n=== Done: ${DRY_RUN ? 'would trigger' : 'triggered'} ${triggered} new audit(s). ===`);
}

main().catch(err => {
  console.error('Script error:', err);
  process.exit(1);
});
