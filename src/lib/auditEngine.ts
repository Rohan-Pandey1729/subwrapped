import { findCatalogMatch } from '../data/services';
import type {
  AuditSummary,
  Cadence,
  Category,
  LeakAlert,
  RawTransaction,
  SubscriptionItem,
} from './types';

const DISCRETIONARY_KEYWORDS = [
  'trader joe',
  'wholefds',
  'whole foods',
  'safeway',
  'kroger',
  'aldi',
  'publix',
  'wegmans',
  'target',
  'walmart',
  'starbucks',
  'dunkin',
  'peet',
  'blue bottle',
  'chipotle',
  'sweetgreen',
  'mcdonald',
  'shell oil',
  'chevron',
  'exxon',
  'mobil',
  'arco',
  'bp ',
  '76 ',
  'uber *trip',
  'lyft *ride',
  'venmo',
  'zelle',
  'cash app',
  'cvs',
  'walgreens',
  'rite aid',
];

export function cleanMerchantKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b(sq|tst|sp|pp|paypal|stripe|pos|ach|dbt|chk|crd)\s*\*?\s*/gi, ' ')
    .replace(/[#*]\s*\w*\d+\w*/g, ' ')
    .replace(/\b\d{4,}\b/g, ' ')
    .replace(/\b(ca|ny|wa|tx|fl|il|ma|de|us|usa|uk|san francisco|seattle|new york|austin)\b/gi, ' ')
    .replace(/\.com|\.io|\.ai|\.net|\.org/gi, '')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function prettifyMerchant(cleaned: string): string {
  if (!cleaned) return 'Recurring Charge';
  return cleaned
    .split(' ')
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function cadenceMultiplierToMonthly(cadence: Cadence): number {
  switch (cadence) {
    case 'weekly':
      return 52 / 12;
    case 'biweekly':
      return 26 / 12;
    case 'monthly':
      return 1;
    case 'quarterly':
      return 1 / 3;
    case 'annual':
      return 1 / 12;
  }
}

export function cadenceLabel(cadence: Cadence): string {
  switch (cadence) {
    case 'weekly':
      return '/wk';
    case 'biweekly':
      return '/2wk';
    case 'monthly':
      return '/mo';
    case 'quarterly':
      return '/qtr';
    case 'annual':
      return '/yr';
  }
}

function daysBetween(aIso: string, bIso: string): number {
  const a = new Date(aIso + 'T12:00:00Z').getTime();
  const b = new Date(bIso + 'T12:00:00Z').getTime();
  return Math.abs(Math.round((a - b) / 86400000));
}

function addDaysIso(iso: string, days: number): string {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function inferNextRenewal(lastDate: string, cadence: Cadence): string {
  const step =
    cadence === 'weekly'
      ? 7
      : cadence === 'biweekly'
      ? 14
      : cadence === 'monthly'
      ? 30
      : cadence === 'quarterly'
      ? 91
      : 365;
  const todayIso = '2026-12-25';
  let next = addDaysIso(lastDate, step);
  let guard = 0;
  while (next < todayIso && guard < 60) {
    next = addDaysIso(next, step);
    guard++;
  }
  return next;
}

function inferCadence(sortedAscDates: string[], catalogMatch?: ReturnType<typeof findCatalogMatch>, avgAmount?: number): Cadence {
  if (sortedAscDates.length === 1) {
    if (catalogMatch?.annualPrice && avgAmount && Math.abs(avgAmount - catalogMatch.annualPrice) / catalogMatch.annualPrice < 0.25) {
      return 'annual';
    }
    return 'monthly';
  }

  // Filter out near-duplicate intervals (<= 5 days) before computing median
  const gaps: number[] = [];
  for (let i = 1; i < sortedAscDates.length; i++) {
    const gap = daysBetween(sortedAscDates[i], sortedAscDates[i - 1]);
    if (gap > 5) gaps.push(gap);
  }
  if (!gaps.length) return 'monthly';
  gaps.sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)];

  if (median <= 9) return 'weekly';
  if (median <= 18) return 'biweekly';
  if (median <= 45) return 'monthly';
  if (median <= 120) return 'quarterly';
  return 'annual';
}

function isDiscretionaryNoise(descLower: string): boolean {
  return DISCRETIONARY_KEYWORDS.some((kw) => descLower.includes(kw));
}

export function detectSubscriptionsFromTransactions(txns: RawTransaction[]): {
  confirmed: SubscriptionItem[];
  maybeRecurring: SubscriptionItem[];
  duplicates: LeakAlert[];
  dateRange?: { start: string; end: string };
} {
  if (!txns.length) {
    return { confirmed: [], maybeRecurring: [], duplicates: [] };
  }

  const allDates = txns.map((t) => t.date).sort();
  const dateRange = { start: allDates[0], end: allDates[allDates.length - 1] };

  // Group by canonical catalog ID when known, otherwise cleaned merchant string
  const groups = new Map<string, { catalog: ReturnType<typeof findCatalogMatch>; items: RawTransaction[] }>();

  for (const t of txns) {
    const catalog = findCatalogMatch(t.description);
    const key = catalog ? `cat:${catalog.id}` : `raw:${cleanMerchantKey(t.description)}`;
    if (!key || key === 'raw:') continue;
    const entry = groups.get(key) || { catalog, items: [] };
    entry.items.push(t);
    groups.set(key, entry);
  }

  const confirmed: SubscriptionItem[] = [];
  const maybeRecurring: SubscriptionItem[] = [];
  const duplicates: LeakAlert[] = [];

  for (const [groupKey, { catalog, items }] of groups.entries()) {
    // Sort chronologically ascending
    const sorted = [...items].sort((a, b) => (a.date > b.date ? 1 : -1));
    const descJoined = sorted[0].description.toLowerCase();
    const isNoise = !catalog && isDiscretionaryNoise(descJoined);

    // Must repeat at least twice OR match a known catalog subscription (even annual once!)
    const isSingleAnnualKnown =
      Boolean(catalog) &&
      sorted.length === 1 &&
      ((catalog?.annualPrice && Math.abs(sorted[0].amount - catalog.annualPrice) / catalog.annualPrice < 0.25) ||
        sorted[0].amount >= 50 ||
        descJoined.includes('annual') ||
        descJoined.includes('yearly') ||
        descJoined.includes('membership'));

    if (sorted.length < 2 && !isSingleAnnualKnown) continue;

    // Duplicate charge check: same group charged twice within <= 5 days for very similar amount
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const gap = daysBetween(curr.date, prev.date);
      const pctDiff = Math.abs(curr.amount - prev.amount) / Math.max(prev.amount, 1);
      if (gap <= 5 && pctDiff <= 0.08 && !isNoise) {
        duplicates.push({
          id: `dup-${groupKey}-${curr.date}`,
          type: 'duplicate',
          severity: 'high',
          title: `Possible double charge: ${catalog?.name || prettifyMerchant(cleanMerchantKey(curr.description))}`,
          detail: `Charged $${prev.amount.toFixed(2)} on ${prev.date} and $${curr.amount.toFixed(2)} on ${curr.date} (${gap}d apart).`,
          impactYearly: Number(curr.amount.toFixed(2)),
          subId: groupKey,
        });
      }
    }

    const amounts = sorted.map((s) => s.amount);
    const latestAmount = amounts[amounts.length - 1];
    const earliestAmount = amounts[0];
    const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const cadence = inferCadence(
      sorted.map((s) => s.date),
      catalog,
      avgAmount
    );
    const monthlyEquiv = Number((latestAmount * cadenceMultiplierToMonthly(cadence)).toFixed(2));
    const annualEquiv = Number((monthlyEquiv * 12).toFixed(2));

    // Detect price hike: latest charge meaningfully higher than earlier charge(s)
    const lowerEarlier = amounts.slice(0, -1).find((a) => latestAmount - a >= 0.75 && (latestAmount - a) / a >= 0.05);
    const previousAmount = lowerEarlier !== undefined ? earliestAmount : undefined;

    // Compute amount variance to separate rigid subscriptions from random shopping repeats
    const varianceRatio = Math.max(...amounts) / Math.max(Math.min(...amounts), 1);
    const highConfidence = Boolean(catalog) || (varianceRatio <= 1.35 && !isNoise);

    const lastCharged = sorted[sorted.length - 1].date;
    const sub: SubscriptionItem = {
      id: groupKey,
      name: catalog?.name || prettifyMerchant(cleanMerchantKey(sorted[0].description)),
      canonicalId: catalog?.id,
      category: catalog?.category || 'Other',
      amount: latestAmount,
      previousAmount,
      cadence,
      monthlyEquiv,
      annualEquiv,
      confidence: highConfidence ? 'high' : 'medium',
      source: 'csv',
      triage: 'undecided',
      lastCharged,
      nextRenewal: inferNextRenewal(lastCharged, cadence),
      chargeCount: sorted.length,
      chargeDates: sorted.map((s) => s.date),
      chargeAmounts: amounts,
      rawDescriptions: Array.from(new Set(sorted.map((s) => s.description))).slice(0, 3),
      cancelUrl: catalog?.cancelUrl,
      difficulty: catalog?.difficulty || 'medium',
      cancelSteps: catalog?.cancelSteps || 'Open the billing settings on the merchant website or check your App Store subscriptions.',
      darkPatternTip: catalog?.darkPatternTip,
      isLikelyDiscretionary: isNoise,
      sourceFiles: Array.from(new Set(sorted.map((s) => s.sourceFile))),
    };

    if (isNoise || (!catalog && varianceRatio > 1.8 && sorted.length >= 2)) {
      maybeRecurring.push(sub);
    } else {
      confirmed.push(sub);
    }
  }

  confirmed.sort((a, b) => b.annualEquiv - a.annualEquiv);
  maybeRecurring.sort((a, b) => b.annualEquiv - a.annualEquiv);

  return { confirmed, maybeRecurring, duplicates, dateRange };
}

/** Future value of monthly contribution compounded at 7% APY over 5 years */
export function fiveYearCompound(monthlyAmount: number, annualRate = 0.07): number {
  const r = annualRate / 12;
  const n = 60;
  if (monthlyAmount <= 0) return 0;
  return Number((monthlyAmount * ((Math.pow(1 + r, n) - 1) / r)).toFixed(0));
}

export function buildAuditSummary(
  subs: SubscriptionItem[],
  duplicateAlerts: LeakAlert[],
  totalTransactionsScanned: number,
  dateRange?: { start: string; end: string }
): AuditSummary {
  let activeMonthly = 0;
  let projected2027Monthly = 0;
  let cutCount = 0;
  let downgradeCount = 0;
  let keepCount = 0;
  let undecidedCount = 0;

  const catMap = new Map<Category, { monthly: number; count: number }>();

  for (const s of subs) {
    const monthly = s.amount * cadenceMultiplierToMonthly(s.cadence);
    activeMonthly += monthly;

    if (s.triage === 'cancel') {
      cutCount++;
    } else if (s.triage === 'downgrade') {
      downgradeCount++;
      const target = s.downgradeMonthly !== undefined ? s.downgradeMonthly : monthly * 0.5;
      projected2027Monthly += target;
    } else if (s.triage === 'keep') {
      keepCount++;
      projected2027Monthly += monthly;
    } else {
      undecidedCount++;
      projected2027Monthly += monthly;
    }

    const curr = catMap.get(s.category) || { monthly: 0, count: 0 };
    curr.monthly += monthly;
    curr.count += 1;
    catMap.set(s.category, curr);
  }

  activeMonthly = Number(activeMonthly.toFixed(2));
  const activeAnnual = Number((activeMonthly * 12).toFixed(2));
  projected2027Monthly = Number(projected2027Monthly.toFixed(2));
  const projected2027Annual = Number((projected2027Monthly * 12).toFixed(2));
  const savedMonthly = Number(Math.max(0, activeMonthly - projected2027Monthly).toFixed(2));
  const savedAnnual = Number(Math.max(0, activeAnnual - projected2027Annual).toFixed(2));

  const categoryTotals = Array.from(catMap.entries())
    .map(([category, v]) => ({
      category,
      monthly: Number(v.monthly.toFixed(2)),
      annual: Number((v.monthly * 12).toFixed(2)),
      count: v.count,
      pct: activeMonthly > 0 ? Math.round((v.monthly / activeMonthly) * 100) : 0,
    }))
    .sort((a, b) => b.monthly - a.monthly);

  // Build leak alerts
  const alerts: LeakAlert[] = [...duplicateAlerts];

  // Price hikes
  for (const s of subs) {
    if (s.previousAmount !== undefined && s.amount > s.previousAmount) {
      const hikePerCycle = s.amount - s.previousAmount;
      const hikeYearly = hikePerCycle * cadenceMultiplierToMonthly(s.cadence) * 12;
      alerts.push({
        id: `hike-${s.id}`,
        type: 'price-hike',
        severity: hikeYearly >= 36 ? 'high' : 'medium',
        title: `Price hike: ${s.name}`,
        detail: `Jumped from $${s.previousAmount.toFixed(2)} to $${s.amount.toFixed(2)} (+${Math.round((hikePerCycle / s.previousAmount) * 100)}%).`,
        impactYearly: Number(hikeYearly.toFixed(2)),
        subId: s.id,
      });
    }
  }

  // Annual renewal shocks
  for (const s of subs) {
    if (s.cadence === 'annual' && s.amount >= 90) {
      alerts.push({
        id: `annual-${s.id}`,
        type: 'annual-shock',
        severity: 'medium',
        title: `Annual hit: ${s.name}`,
        detail: `Bills $${s.amount.toFixed(2)} all at once${s.nextRenewal ? ` (est. next: ${s.nextRenewal})` : ''}.`,
        impactYearly: Number(s.amount.toFixed(2)),
        subId: s.id,
      });
    }
  }

  // Category overlaps
  for (const cat of categoryTotals) {
    if (cat.count >= 2 && (cat.category === 'Streaming' || cat.category === 'AI & Dev' || cat.category === 'Cloud & Apps' || cat.category === 'Music & Audio')) {
      alerts.push({
        id: `overlap-${cat.category}`,
        type: 'overlap',
        severity: cat.count >= 3 ? 'high' : 'medium',
        title: `${cat.count} overlapping ${cat.category} plans`,
        detail: `You're paying $${cat.monthly.toFixed(2)}/mo combined in ${cat.category}. Cutting just one saves big.`,
        impactYearly: Number((cat.annual / cat.count).toFixed(0)),
        category: cat.category,
      });
    }
  }

  alerts.sort((a, b) => (a.severity === b.severity ? b.impactYearly - a.impactYearly : a.severity === 'high' ? -1 : 1));

  // Leak grade based on annual subscription drain + overlap count
  let grade: AuditSummary['grade'] = 'A+';
  let gradeLabel = 'Air-tight ledger';
  const overlapCount = alerts.filter((a) => a.type === 'overlap').length;
  const score = activeAnnual + overlapCount * 350 + duplicateAlerts.length * 400;

  if (score <= 600) {
    grade = 'A+';
    gradeLabel = 'Disciplined minimalist';
  } else if (score <= 1200) {
    grade = 'A';
    gradeLabel = 'Mostly lean';
  } else if (score <= 2000) {
    grade = 'B';
    gradeLabel = 'Room to trim';
  } else if (score <= 3000) {
    grade = 'C';
    gradeLabel = 'Quietly leaking';
  } else if (score <= 4200) {
    grade = 'D';
    gradeLabel = 'Heavy recurring bleed';
  } else {
    grade = 'F';
    gradeLabel = 'Code-red autopay';
  }

  // Fun shareable persona
  const topCat = categoryTotals[0]?.category;
  let personaTitle = 'The Quiet Autopay Collector';
  let personaSubtitle = 'A tidy stack with a few forgotten corners.';

  if (activeAnnual <= 750) {
    personaTitle = 'The Minimalist Monk';
    personaSubtitle = 'Your card statement sleeps peacefully at night.';
  } else if (topCat === 'AI & Dev') {
    personaTitle = 'The Token Maximalist';
    personaSubtitle = 'Paying rent to at least two AI labs simultaneously.';
  } else if (topCat === 'Streaming') {
    personaTitle = 'The Streaming Sommelier';
    personaSubtitle = 'Subscribed to everything. Still scrolls for 25 minutes.';
  } else if (topCat === 'Cloud & Apps') {
    personaTitle = 'The SaaS Patron Saint';
    personaSubtitle = 'Keeping three cloud drives and a PDF editor in business.';
  } else if (topCat === 'Health & Fitness') {
    personaTitle = 'The Aspirational Athlete';
    personaSubtitle = 'High-intent wellness spending — now check your check-ins.';
  } else if (topCat === 'Food & Delivery') {
    personaTitle = 'The Convenience Aristocrat';
    personaSubtitle = 'Saving trips to the fridge, one membership at a time.';
  } else if (subs.length >= 10) {
    personaTitle = 'The Free-Trial Alchemist';
    personaSubtitle = 'Turned "I will cancel before Friday" into an annual hobby.';
  }

  return {
    totalSubs: subs.length,
    activeMonthly,
    activeAnnual,
    projected2027Monthly,
    projected2027Annual,
    savedMonthly,
    savedAnnual,
    fiveYearOpportunity: fiveYearCompound(activeMonthly),
    fiveYearSaved: fiveYearCompound(savedMonthly),
    cutCount,
    downgradeCount,
    keepCount,
    undecidedCount,
    grade,
    gradeLabel,
    personaTitle,
    personaSubtitle,
    categoryTotals,
    alerts,
    totalTransactionsScanned,
    dateRange,
  };
}

export function fmtUsd(n: number, decimals = 2): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function fmtUsdWhole(n: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(n));
}
