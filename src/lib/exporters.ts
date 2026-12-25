import type { AuditSummary, SubscriptionItem } from './types';
import { cadenceMultiplierToMonthly, fmtUsd } from './auditEngine';

/** Only allow safe https: URLs before rendering external links or embedding in exports */
export function safeExternalUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:') return parsed.toString();
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Neutralize CSV / Excel formula injection (CWE-1236).
 * Any cell beginning with =, +, -, @, tab, or CR is prefixed with a single quote.
 */
export function sanitizeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  const trimmedLeading = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmedLeading)
    ? `'${trimmedLeading}`
    : trimmedLeading;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function icsDate(iso: string): string {
  const clean = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : '2027-01-15';
  return clean.replace(/-/g, '');
}

function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Generates an RFC 5545 .ics calendar file reminding the user 3 days before
 * every renewal so they never get surprised by an unwanted auto-renew again.
 */
export function exportRenewalCalendarIcs(subs: SubscriptionItem[], singleOnly = false) {
  const active = subs.filter((s) => s.triage !== 'cancel');
  const list = singleOnly ? active.slice(0, 1) : active;
  if (!list.length) return;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SubWrapped//2027 Renewal Guard//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:SubWrapped 2027 Renewals',
  ];

  const stamp = '20261225T120000Z';

  for (const s of list) {
    const startDate = s.nextRenewal || '2027-01-15';
    const dStart = icsDate(startDate);
    const freq =
      s.cadence === 'weekly'
        ? 'WEEKLY'
        : s.cadence === 'biweekly'
        ? 'WEEKLY;INTERVAL=2'
        : s.cadence === 'monthly'
        ? 'MONTHLY'
        : s.cadence === 'quarterly'
        ? 'MONTHLY;INTERVAL=3'
        : 'YEARLY';

    const safeUrl = safeExternalUrl(s.cancelUrl);
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${s.id.replace(/[^a-zA-Z0-9_-]/g, '')}-${dStart}@subwrapped.vercel.app`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${dStart}`);
    lines.push(`RRULE:FREQ=${freq}`);
    lines.push(`SUMMARY:${escapeIcs(`Renewal Check: ${s.name} (${fmtUsd(s.amount)})`)}`);
    lines.push(
      `DESCRIPTION:${escapeIcs(
        `SubWrapped Renewal Guard — Est. ${fmtUsd(s.amount)} (${s.cadence}).${
          safeUrl ? ` Cancel link: ${safeUrl}` : ''
        }`
      )}`
    );
    lines.push('BEGIN:VALARM');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeIcs(`${s.name} renews in 3 days (${fmtUsd(s.amount)})`)}`);
    lines.push('TRIGGER:-P3D');
    lines.push('END:VALARM');
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  downloadBlob(blob, singleOnly ? 'subwrapped-next-renewal.ics' : 'subwrapped-2027-renewals.ics');
}

export function exportAuditCsv(subs: SubscriptionItem[]) {
  const headers = [
    'Name',
    'Category',
    'Triage Status',
    'Charge Amount',
    'Cadence',
    'Monthly Cost',
    'Yearly Cost',
    'Previous Price',
    'Next Renewal',
    'Cancel Difficulty',
    'Cancel URL',
    'Notes',
  ];

  const rows = subs.map((s) => {
    const monthly = s.amount * cadenceMultiplierToMonthly(s.cadence);
    return [
      s.name,
      s.category,
      s.triage,
      s.amount.toFixed(2),
      s.cadence,
      monthly.toFixed(2),
      (monthly * 12).toFixed(2),
      s.previousAmount ? s.previousAmount.toFixed(2) : '',
      s.nextRenewal || '',
      s.difficulty || '',
      safeExternalUrl(s.cancelUrl) || '',
      s.notes || '',
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\r\n');
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'subwrapped-2027-reset.csv');
}

/** Downloads a clean sample CSV so hesitant visitors can test uploading a real file first */
export function downloadSampleCsv(txns: { date: string; description: string; amount: number }[]) {
  const headers = ['Transaction Date', 'Description', 'Amount'];
  const rows = txns.map((t) =>
    [t.date, t.description, (-Math.abs(t.amount)).toFixed(2)].map(sanitizeCsvCell).join(',')
  );
  const csv = [headers.join(','), ...rows].join('\r\n');
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'sample-2026-statement.csv');
}

export function generateCancelScript(
  kind: 'cancel' | 'duplicate' | 'price-hike',
  subName: string,
  amount: number,
  previousAmount?: number
): string {
  const amt = fmtUsd(amount);
  if (kind === 'duplicate') {
    return `Subject: Duplicate charge refund request — ${subName}\n\nHi ${subName} Support,\n\nWhile reviewing my bank statement, I noticed I was billed ${amt} twice within a few days for the same subscription.\n\nCould you please refund the duplicate charge back to my original payment method and send confirmation once processed?\n\nAccount email: [your email]\nCharge dates: [date 1] and [date 2]\n\nThank you!`;
  }
  if (kind === 'price-hike') {
    const prev = previousAmount ? fmtUsd(previousAmount) : '[previous price]';
    return `Subject: Subscription rate change / cancellation — ${subName}\n\nHi ${subName} Team,\n\nI noticed my subscription rate increased from ${prev} to ${amt}. I'm auditing my recurring expenses for 2027 and would like to know if I can remain at my previous rate or switch to a lower tier.\n\nIf no legacy or discounted rate is available, please cancel my auto-renewal immediately and confirm in writing.\n\nAccount email: [your email]\n\nThanks,`;
  }
  return `Subject: Request to cancel ${subName} membership immediately\n\nHi ${subName} Support,\n\nPlease cancel my ${subName} subscription (${amt}) effective immediately and disable all future auto-renewals.\n\nI do not wish to pause or accept a promotional offer. Please waive any early-termination fee if applicable and reply with written confirmation of my cancellation and final billing date.\n\nAccount email: [your email]\nFull name: [your name]\n\nThank you!`;
}

export function generateShareText(summary: AuditSummary, hideAmounts: boolean): string {
  const top = summary.categoryTotals[0]?.category || 'subscriptions';
  const actionSummary =
    summary.downgradeCount > 0
      ? `Cut ${summary.cutCount} & trimmed ${summary.downgradeCount}`
      : `Cut ${summary.cutCount}`;
  if (hideAmounts) {
    return `Just ran my 2026 subscription autopsy on SubWrapped (zero bank login, 100% private in browser).\n\nGrade: ${summary.grade} — "${summary.personaTitle}"\nTop leak category: ${top}\nSubscriptions adjusted for 2027: ${actionSummary} of ${summary.totalSubs}\n\nAudit yours in 60 seconds: https://subwrapped.vercel.app`;
  }
  const savedLine =
    summary.savedAnnual > 0
      ? `${actionSummary} subs → saving $${Math.round(summary.savedAnnual).toLocaleString()}/yr in 2027.`
      : `Found ${summary.alerts.length} hidden leak alert${summary.alerts.length === 1 ? '' : 's'}.`;
  return `Just ran my 2026 subscription autopsy on SubWrapped (100% local, zero bank login).\n\n$${Math.round(summary.activeAnnual).toLocaleString()}/yr in recurring spend · Grade ${summary.grade} (${summary.personaTitle}).\n${savedLine}\n\nTry it free: https://subwrapped.vercel.app`;
}
