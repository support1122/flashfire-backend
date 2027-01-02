// The BDAs who are in the Sales Tracker sheet and get the WhatsApp greeting and follow-up alerts.
// This is the only list: the sheet feed, the alerts and the WhatsApp bridges all read it, so adding a BDA is one line
// here plus their bridge's WHATSAPP_BRIDGE_URL_<KEY> and WHATSAPP_BRIDGE_TOKEN_<KEY> on the server.
//
//   sheetName         the value in the sheet's own dropdown; it must match exactly for the sheet's formulas
//   usesLegacyBridge  falls back to the old shared WHATSAPP_BRIDGE_URL / WHATSAPP_BRIDGE_TOKEN. Never set it for a new
//                     BDA: their clients would be checked against someone else's WhatsApp.

export const SALES_EXECUTIVES = Object.freeze([
  { key: 'kalpataru', email: 'kalpataru@flashfirehq.com', name: 'Kalpataru', sheetName: 'Kalpataru', usesLegacyBridge: true },
  // The sheet's own dropdown and the Manager tab spell this one "Sidhharth".
  { key: 'siddhartha', email: 'siddhartha@flashfirehq.com', name: 'Siddhartha', sheetName: 'Sidhharth', usesLegacyBridge: true },
  { key: 'simran', email: 'simran@flashfirehq.com', name: 'Simran', sheetName: 'Simran' },
]);

export const SALES_EXECUTIVE_EMAILS = Object.freeze(SALES_EXECUTIVES.map((x) => x.email));

// A booking with no host, or one hosted by someone outside the list, has always been checked on this WhatsApp.
const DEFAULT_KEY = 'siddhartha';

/** Whose WhatsApp to check for a booking: its Calendly host, else the BDA it first belonged to. */
export function executiveKeyFor(booking) {
  const email = String(booking?.calendlyHost?.email || booking?.originalBda?.email || '').trim().toLowerCase();
  return SALES_EXECUTIVES.find((x) => x.email === email)?.key ?? DEFAULT_KEY;
}

export function executiveName(key) {
  return SALES_EXECUTIVES.find((x) => x.key === key)?.name ?? key;
}
