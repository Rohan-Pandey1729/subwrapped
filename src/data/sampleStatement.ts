import type { RawTransaction } from '../lib/types';

/**
 * Generates a realistic 12-month sample bank statement (2026) containing:
 * - Discretionary noise (groceries, coffee, gas, dining, Amazon orders)
 * - 11 recurring subscriptions across multiple categories
 * - 2 sneaky price hikes (Netflix $15.49 → $17.99, Spotify $10.99 → $11.99)
 * - 1 duplicate charge (ChatGPT Plus billed twice within 2 days)
 * - 1 forgotten annual renewal (MasterClass $180/yr)
 * - Category overlaps (Streaming x3, AI x2, Cloud x2)
 */
export function buildSampleStatement(): RawTransaction[] {
  const txns: RawTransaction[] = [];
  let seq = 1;
  const push = (date: string, description: string, amount: number) => {
    txns.push({
      id: `sample-${seq++}`,
      date,
      description,
      amount: Number(amount.toFixed(2)),
      sourceFile: 'sample-2026-chase.csv',
    });
  };

  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, '0');

    // Netflix — price hike in July ($15.49 -> $17.99)
    push(`2026-${mm}-03`, 'NETFLIX.COM *884210 CA', m >= 7 ? 17.99 : 15.49);

    // Spotify — price hike in September ($10.99 -> $11.99)
    push(`2026-${mm}-07`, 'SPOTIFY USA *P29384 NY', m >= 9 ? 11.99 : 10.99);

    // ChatGPT Plus
    push(`2026-${mm}-11`, 'OPENAI *CHATGPT SUBSCR CA', 20.0);
    // Accidental duplicate charge in November!
    if (m === 11) {
      push(`2026-${mm}-13`, 'OPENAI *CHATGPT SUBSCR CA', 20.0);
    }

    // Claude Pro (AI overlap!)
    if (m >= 4) {
      push(`2026-${mm}-15`, 'ANTHROPIC *CLAUDE.AI CA', 20.0);
    }

    // Adobe Creative Cloud (expensive zombie!)
    push(`2026-${mm}-09`, 'ADOBE *CREATIVE CLOUD CA', 59.99);

    // Max (Streaming overlap)
    push(`2026-${mm}-19`, 'HBO MAX *STREAMING NY', 16.99);

    // YouTube Premium (Streaming overlap)
    push(`2026-${mm}-22`, 'GOOGLE *YOUTUBE PREMIUM', 13.99);

    // iCloud+
    push(`2026-${mm}-05`, 'APPLE.COM/BILL ICLOUD 200GB', 2.99);

    // Dropbox Plus (Cloud overlap!)
    push(`2026-${mm}-16`, 'DROPBOX*SUBSCRIPTION CA', 11.99);

    // DoorDash DashPass
    push(`2026-${mm}-14`, 'DD *DASHPASS MONTHLY CA', 9.99);

    // Gym membership
    push(`2026-${mm}-02`, 'PLANET FITNESS #0421 ACH', 24.99);

    // NYTimes intro → jump!
    push(`2026-${mm}-24`, 'NYTIMES DIGITAL SUB', m >= 8 ? 17.0 : 4.0);

    // Discretionary noise so parser proves it separates real subs from coffee/groceries
    push(`2026-${mm}-04`, 'TRADER JOE S #142 SEATTLE', 68.42 + (m % 4) * 9.15);
    push(`2026-${mm}-08`, 'STARBUCKS STORE 04821', 6.45);
    push(`2026-${mm}-12`, 'SHELL OIL 57492018', 46.2 + (m % 3) * 4.5);
    push(`2026-${mm}-18`, 'UBER *TRIP HELP.UBER.COM', 19.8);
    push(`2026-${mm}-21`, 'WHOLEFDS MKT #10248', 84.11);
    push(`2026-${mm}-26`, 'STARBUCKS STORE 04821', 5.95);
    push(`2026-${mm}-28`, 'TRADER JOE S #142 SEATTLE', 59.3);
  }

  // Annual shock charge (MasterClass)
  push('2026-01-19', 'MASTERCLASS ANNUAL MEMBERSHIP', 180.0);
  // Second annual renewal example
  push('2026-02-04', 'AMAZON PRIME MEMBERSHIP', 139.0);

  return txns.sort((a, b) => (a.date < b.date ? 1 : -1));
}
