'use strict';
const crypto  = require('crypto');
const express = require('express');

const app  = express();
const PORT = process.env.PORT || 8080;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function verifySlackSignature(secret, rawBody, timestamp, slackSig) {
  if (!timestamp || !slackSig) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const computed = 'v0=' + crypto
    .createHmac('sha256', secret)
    .update(`v0:${timestamp}:${rawBody}`)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(slackSig));
  } catch {
    return false;
  }
}

async function slackPost(token, channel, text, thread_ts) {
  await fetch('https://slack.com/api/chat.postMessage', {
    method:  'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body:    JSON.stringify({ channel, text, ...(thread_ts ? { thread_ts } : {}) }),
  });
}

// HubSpot sometimes posts the same booking alert several times within a
// minute (Rachel Ciccone, 10/28: three posts in 45s). Drop repeats of the same
// text within 2 minutes. Best-effort (per container); the change-handler
// workflow also skips firms it has already started.
const recentBookings = new Map();
function isRepeatBooking(text) {
  const key = text.replace(/\s+/g, ' ').trim();
  const now = Date.now();
  for (const [k, t] of recentBookings) if (now - t > 120_000) recentBookings.delete(k);
  if (recentBookings.has(key)) return true;
  recentBookings.set(key, now);
  return false;
}

async function githubDispatch(pat, repo, instruction, slackChannel, slackTs, eventType = 'slack-change-request', extra = {}) {
  const res = await fetch(`https://api.github.com/repos/${repo}/dispatches`, {
    method:  'POST',
    headers: {
      Authorization:  `Bearer ${pat}`,
      Accept:         'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      event_type:     eventType,
      client_payload: { instruction, slack_channel: slackChannel, slack_thread_ts: slackTs, ...extra },
    }),
  });
  // Log GitHub's reply every time. A 204 only means GitHub accepted the event;
  // it has (rarely) accepted one and never started the run (Donald Cioffi,
  // 12/2). This line, next to the run list in GitHub Actions, shows which
  // side lost it. audit-scheduler.yml catches lost booking alerts.
  const reqId = res.headers.get('x-github-request-id') || '-';
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub dispatch failed ${res.status} (event=${eventType}, request=${reqId}): ${body}`);
  }
  console.log(`GitHub dispatch accepted: status=${res.status} event=${eventType} request=${reqId}`);
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

// express.raw() gives us the unmodified body Buffer — required for Slack
// signature verification (any JSON parsing would change the raw bytes).
app.post('/api/slack', express.raw({ type: '*/*' }), async (req, res) => {
  // Ignore Slack retries — the first delivery already dispatched the workflow
  if (req.headers['x-slack-retry-num']) return res.status(200).json({ ok: true });

  const rawBody = req.body.toString();
  const payload = JSON.parse(rawBody);

  // Handle the one-time URL verification challenge BEFORE signature checking.
  // Slack sends this when you first save the Event Subscriptions URL.
  if (payload.type === 'url_verification') {
    return res.status(200).json({ challenge: payload.challenge });
  }

  // Verify signature for all real events
  if (!verifySlackSignature(
    process.env.SLACK_SIGNING_SECRET,
    rawBody,
    req.headers['x-slack-request-timestamp'],
    req.headers['x-slack-signature'],
  )) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  const event = payload.event;

  console.log(`event type=${event?.type} subtype=${event?.subtype} bot_id=${event?.bot_id} channel=${event?.channel} expected=${process.env.SLACK_CHANNEL_ID}`);

  if (!event || event.channel !== process.env.SLACK_CHANNEL_ID) {
    return res.status(200).json({ ok: true });
  }

  const token = process.env.SLACK_BOT_TOKEN;
  const pat   = process.env.GITHUB_PAT;
  const repo  = process.env.GITHUB_REPO || 'SMB-Team-Technology/workwith-smbteam';
  const text  = event.text || '';

  // HubSpot proposal booking notifications — bot messages matching the pattern
  const isProposalBooking =
    (event.type === 'message') &&
    (text.includes('Closer booked a Proposal Call') || text.includes('Law Firm Proposal Review'));

  if (isProposalBooking) {
    if (isRepeatBooking(text)) {
      console.log(`Repeat of a booking alert from the last 2 minutes — ignoring`);
      return res.status(200).json({ ok: true });
    }
    console.log(`HubSpot proposal booking detected, dispatching audit trigger: ${text.replace(/\s+/g, ' ').slice(0, 200)}`);
    await githubDispatch(pat, repo, text, event.channel, event.ts);
    return res.status(200).json({ ok: true });
  }

  // Slack sends an @mention of this bot twice: as a `message` and as an
  // `app_mention`. Only the app_mention is dispatched (below, with its
  // thread), so a reply like "@bot lock it in" isn't handled by two
  // workflows at once.
  const botUserId = payload.authorizations?.[0]?.user_id || process.env.SLACK_BOT_USER_ID;
  const mentionsBot = !!botUserId && text.includes(`<@${botUserId}>`);

  // Threaded replies from humans — may be a seller responding to a Phase 1
  // proposal review request (lock it in / ask why / propose changes). We
  // don't know here which thread that is (this bot is stateless), so every
  // human threaded reply is dispatched and the workflow itself checks
  // whether the thread_ts matches a pending proposal_review.json; if not,
  // it's a no-op. Bot-authored replies (bot_id set) are excluded so the
  // bot's own follow-ups never re-trigger this.
  const isThreadReply =
    event.type === 'message' &&
    !event.bot_id &&
    !mentionsBot &&
    !!event.thread_ts &&
    event.thread_ts !== event.ts;

  if (isThreadReply) {
    console.log(`Threaded reply detected in ${event.thread_ts}, dispatching proposal-response check`);
    await githubDispatch(pat, repo, text, event.channel, event.thread_ts, 'slack-proposal-response');
    return res.status(200).json({ ok: true });
  }

  // Handle @mentions from humans (ignore bot senders)
  if (
    event.type    !== 'app_mention' ||
    event.bot_id
  ) {
    return res.status(200).json({ ok: true });
  }

  // Acknowledge in-thread before dispatching so the user sees an immediate reply
  // An @mention inside a thread carries that thread, so the workflow knows
  // which firm's proposal it's about instead of guessing from the text.
  const parentThreadTs = event.thread_ts && event.thread_ts !== event.ts ? event.thread_ts : '';
  await slackPost(token, event.channel, `Got it — on it. I'll reply here when it's done.`, event.thread_ts || event.ts);
  await githubDispatch(pat, repo, text, event.channel, event.ts, 'slack-change-request', { parent_thread_ts: parentThreadTs });

  return res.status(200).json({ ok: true });
});

// Health check — Cloud Run probes this to confirm the container is up
app.get('/health', (_req, res) => res.status(200).send('ok'));

app.listen(PORT, () => console.log(`SMB Audit Slack Bot listening on port ${PORT}`));
