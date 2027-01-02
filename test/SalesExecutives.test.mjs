// The one BDA list behind the Sales Tracker feed, the WhatsApp alerts and the bridges. No database, no network.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SALES_EXECUTIVES, executiveKeyFor, executiveName } from '../Utils/SalesExecutives.js';
import { bridgeConfig } from '../Utils/WhatsAppBridge.js';
import { buildGreetingQuery, checkGreetingAlerts } from '../Utils/GreetingAlerts.js';
import { buildSalesSheetLeads } from '../Utils/SalesSheetLeads.js';
import { SEED_PROFILES, trackingStart } from '../Utils/BdaSeed.js';

const SIMRAN = 'simran@flashfirehq.com';
const exec = (key) => SALES_EXECUTIVES.find((x) => x.key === key);

describe('executiveKeyFor', () => {
  it('picks each BDA by their own email', () => {
    for (const x of SALES_EXECUTIVES) assert.equal(executiveKeyFor({ calendlyHost: { email: x.email } }), x.key);
    assert.equal(executiveKeyFor({ calendlyHost: { email: 'Simran@FlashfireHQ.com' } }), 'simran');
    assert.equal(executiveKeyFor({ originalBda: { email: SIMRAN } }), 'simran');
    assert.equal(executiveName('simran'), 'Simran');
  });
  it('keeps the old default for a booking with no listed host', () => {
    assert.equal(executiveKeyFor({}), 'siddhartha');
    assert.equal(executiveKeyFor({ calendlyHost: { email: 'someone@flashfirehq.com' } }), 'siddhartha');
  });
});

describe('bridgeConfig', () => {
  const shared = { WHATSAPP_BRIDGE_URL: 'https://shared.test', WHATSAPP_BRIDGE_TOKEN: 'shared' };
  it('never checks Simran on the shared WhatsApp', () => {
    assert.deepEqual(bridgeConfig(exec('simran'), shared), { url: undefined, token: undefined });
  });
  it('uses the BDA\'s own bridge once it is set', () => {
    const env = { ...shared, WHATSAPP_BRIDGE_URL_SIMRAN: 'https://simran.test', WHATSAPP_BRIDGE_TOKEN_SIMRAN: 't' };
    assert.deepEqual(bridgeConfig(exec('simran'), env), { url: 'https://simran.test', token: 't' });
  });
  it('keeps the shared fallback for Siddhartha and Kalpataru', () => {
    for (const key of ['siddhartha', 'kalpataru']) {
      assert.deepEqual(bridgeConfig(exec(key), shared), { url: 'https://shared.test', token: 'shared' });
    }
  });
});

describe('greeting alerts', () => {
  it('covers Simran and checks their own bridge', async () => {
    assert.ok(buildGreetingQuery(new Date())['calendlyHost.email'].$in.includes(SIMRAN));
    const now = new Date('2027-01-04T13:00:00Z');
    const row = { _id: 's', clientName: 'Asha', clientPhone: '+447000000001', scheduledEventStartTime: new Date('2027-01-04T11:00:00Z'), calendlyHost: { email: SIMRAN, name: 'Simran' }, bdaGreetingAlertSentAt: null };
    const asked = [];
    const posts = [];
    const out = await checkGreetingAlerts({
      now,
      webhook: 'https://discord.test/hook',
      model: { find: () => ({ select: () => ({ lean: async () => [row] }) }), findOneAndUpdate: async () => row, updateOne: async () => {} },
      send: async (_url, msg) => { posts.push(msg); return { ok: true }; },
      bridgeStatus: async (key) => { asked.push(key); return { ok: true, auth_state: 'connected' }; },
      sentAfter: async (_phone, _at, key) => { asked.push(key); return { sent: false }; },
    });
    assert.equal(out.alerted, 1);
    assert.deepEqual(asked, ['simran', 'simran']);
    assert.match(posts[0], /\*\*BDA:\*\* Simran/);
  });
});

describe('sales sheet', () => {
  it('gives Simran their own group', async () => {
    const chain = (rows) => ({ sort: () => chain(rows), select: () => chain(rows), lean: async () => rows });
    const lead = { bookingId: 'x', clientName: 'X', clientPhone: '+447000000009', leadTemperature: { value: 'hot', ratedByEmail: SIMRAN, ratedAt: new Date('2027-01-05T10:00:00Z') }, bookingStatus: 'completed' };
    const out = await buildSalesSheetLeads('2027-01', { Bookings: { find: () => chain([lead]) }, Calls: { find: () => chain([]) } });
    const group = out.executives.find((x) => x.key === 'simran');
    assert.equal(group.sheetName, 'Simran');
    assert.deepEqual(group.leads.map((l) => l.bookingId), ['x']);
    assert.equal(out.skippedOtherExecutives, 0);
  });
});

describe('trackingStart', () => {
  const seed = SEED_PROFILES.find((s) => s.email === SIMRAN);
  it('waits for Monday 4 January 2027 IST when seeded earlier', () => {
    assert.equal(trackingStart(seed, new Date('2027-01-02T10:00:00Z')).toISOString(), '2027-01-03T18:30:00.000Z');
  });
  it('uses the seeding time when seeded later, so old meetings are never judged', () => {
    const late = new Date('2027-01-06T10:00:00Z');
    assert.equal(+trackingStart(seed, late), +late);
  });
  it('is the seeding time for a profile with no start date', () => {
    const now = new Date('2027-01-02T10:00:00Z');
    assert.equal(+trackingStart(SEED_PROFILES[0], now), +now);
  });
});
