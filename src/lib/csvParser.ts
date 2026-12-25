import Papa from 'papaparse';
import type { ColumnMapping, PendingCsvImport, RawTransaction } from './types';

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
}

function pickHeader(headers: string[], candidates: string[]): string | undefined {
  const norm = headers.map((raw) => ({ raw, key: normalizeHeader(raw) }));
  for (const cand of candidates) {
    const exact = norm.find((n) => n.key === cand);
    if (exact) return exact.raw;
  }
  for (const cand of candidates) {
    const partial = norm.find((n) => n.key.includes(cand));
    if (partial) return partial.raw;
  }
  return undefined;
}

export function detectColumnMapping(headers: string[], rows: Record<string, string>[]): ColumnMapping {
  const dateCol =
    pickHeader(headers, [
      'transaction date',
      'trans date',
      'posting date',
      'post date',
      'date',
      'started date',
      'completed date',
      'created at',
    ]) || headers[0] || '';

  const descCol =
    pickHeader(headers, [
      'description',
      'merchant',
      'merchant name',
      'payee',
      'name',
      'original description',
      'memo',
      'details',
      'narrative',
    ]) || headers[1] || headers[0] || '';

  const debitCol = pickHeader(headers, ['debit', 'withdrawal', 'charge', 'amount out', 'spent']);
  const creditCol = pickHeader(headers, ['credit', 'deposit', 'payment', 'amount in']);

  const amountCol =
    pickHeader(headers, ['amount usd', 'amount', 'total', 'value', 'transaction amount', 'net']) ||
    (!debitCol ? headers[2] : undefined);

  // Heuristic for Amex / Apple Card / Capital One where expenses are positive numbers
  let invertSigns = false;
  if (amountCol && rows.length > 0 && !debitCol) {
    const sampleNums = rows
      .slice(0, 40)
      .map((r) => parseNumber(r[amountCol]))
      .filter((n): n is number => n !== null && n !== 0);
    const negCount = sampleNums.filter((n) => n < 0).length;
    const posCount = sampleNums.filter((n) => n > 0).length;
    // If majority are negative (Chase, BoA, Mercury checking), expenses are negative
    // If majority are positive (Amex, Apple Card), expenses are positive -> invertSigns = false (we treat positive as spend)
    invertSigns = negCount > posCount;
  }

  return {
    dateCol,
    descCol,
    amountCol: debitCol && creditCol ? undefined : amountCol,
    debitCol: debitCol && creditCol ? debitCol : undefined,
    creditCol: debitCol && creditCol ? creditCol : undefined,
    invertSigns,
  };
}

export function parseNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  let cleaned = String(raw).trim();
  if (!cleaned) return null;
  const parenNeg = /^\(.*\)$/.test(cleaned);
  cleaned = cleaned.replace(/[()$\s£€¥]/g, '');
  // Handle European format like 1.234,56
  if (cleaned.includes(',') && cleaned.includes('.')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (cleaned.includes(',') && /,\d{2}$/.test(cleaned)) {
    cleaned = cleaned.replace(',', '.');
  } else {
    cleaned = cleaned.replace(/,/g, '');
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return parenNeg ? -Math.abs(num) : num;
}

export function parseDateToIso(raw: string | undefined): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }

  // MM/DD/YYYY or MM-DD-YY
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (m) {
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    const p1 = Number(m[1]);
    const p2 = Number(m[2]);
    // Handle obvious DD/MM/YYYY when first part > 12
    const [month, day] = p1 > 12 ? [p2, p1] : [p1, p2];
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    return `${y}-${mo}-${da}`;
  }
  return null;
}

export function applyColumnMapping(
  rows: Record<string, string>[],
  mapping: ColumnMapping,
  fileName: string
): RawTransaction[] {
  const txns: RawTransaction[] = [];
  let seq = 1;

  for (const row of rows) {
    const date = parseDateToIso(row[mapping.dateCol]);
    const desc = (row[mapping.descCol] || '').trim();
    if (!date || !desc) continue;

    // Filter obvious credit card payment / autopay lines
    if (/\b(autopay|payment thank you|online payment|credit crd epay|ach payment|transfer from|transfer to)\b/i.test(desc)) {
      continue;
    }

    let spend = 0;
    if (mapping.debitCol && mapping.creditCol) {
      const debit = parseNumber(row[mapping.debitCol]) || 0;
      const credit = parseNumber(row[mapping.creditCol]) || 0;
      if (Math.abs(debit) > 0) {
        spend = Math.abs(debit);
      } else if (Math.abs(credit) > 0) {
        continue; // ignore income/refund credits for recurring spend audit
      }
    } else if (mapping.amountCol) {
      const rawAmt = parseNumber(row[mapping.amountCol]);
      if (rawAmt === null || rawAmt === 0) continue;
      if (mapping.invertSigns) {
        // Negative = expense
        if (rawAmt > 0) continue;
        spend = Math.abs(rawAmt);
      } else {
        // Positive = expense
        if (rawAmt < 0) continue;
        spend = rawAmt;
      }
    }

    if (spend < 0.99 || spend > 25000) continue;

    txns.push({
      id: `${fileName}-${seq++}`,
      date,
      description: desc,
      amount: Number(spend.toFixed(2)),
      sourceFile: fileName,
    });
  }

  return txns.sort((a, b) => (a.date < b.date ? 1 : -1));
}

const MAX_CSV_BYTES = 10 * 1024 * 1024; // 10 MB safety cap
const MAX_CSV_ROWS = 50000;

export async function parseCsvFile(file: File): Promise<{
  transactions?: RawTransaction[];
  pending?: PendingCsvImport;
  error?: string;
}> {
  if (file.size > MAX_CSV_BYTES) {
    return { error: `"${file.name}" is larger than 10 MB. Export just the last 12 months as CSV and try again.` };
  }
  const lowerName = file.name.toLowerCase();
  if (
    lowerName.endsWith('.pdf') ||
    lowerName.endsWith('.xlsx') ||
    lowerName.endsWith('.xls') ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.zip')
  ) {
    return {
      error: `We read .csv files only (for privacy). In your bank portal, choose "Download CSV / Spreadsheet" instead of ${file.name.split('.').pop()?.toUpperCase()}.`,
    };
  }
  const text = await file.text();
  // Reject obvious binary bytes (NUL chars)
  if (text.includes('\u0000')) {
    return { error: `"${file.name}" looks like a binary file, not a plain CSV statement.` };
  }
  return parseCsvText(text, file.name);
}

export function parseCsvText(text: string, fileName: string): {
  transactions?: RawTransaction[];
  pending?: PendingCsvImport;
  error?: string;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return { error: 'That file appears to be empty.' };
  }

  const parsed = Papa.parse<Record<string, string>>(trimmed, {
    header: true,
    skipEmptyLines: 'greedy',
    preview: MAX_CSV_ROWS,
    transformHeader: (h) => h.trim(),
  });

  const headers = (parsed.meta.fields || []).filter(Boolean);
  const rows = (parsed.data || []).filter((r) => Object.values(r).some((v) => String(v || '').trim() !== ''));

  if (headers.length < 2 || rows.length === 0) {
    // Fallback for headerless pasted lines (e.g. "2026-11-03 Netflix $17.99")
    const pasted = parseFreeformLines(trimmed, fileName);
    if (pasted.length > 0) return { transactions: pasted };
    return { error: 'Could not find Date, Description, and Amount columns. Try mapping manually or pasting rows.' };
  }

  const suggested = detectColumnMapping(headers, rows);
  const confidenceHeaders =
    Boolean(pickHeader(headers, ['date', 'transaction date', 'posting date', 'trans date', 'post date'])) &&
    Boolean(pickHeader(headers, ['description', 'merchant', 'payee', 'name', 'original description', 'memo'])) &&
    Boolean(
      pickHeader(headers, ['amount', 'debit', 'total', 'transaction amount', 'amount usd'])
    );

  if (!confidenceHeaders) {
    return {
      pending: {
        fileName,
        headers,
        sampleRows: rows.slice(0, 5),
        allRows: rows,
        suggested,
      },
    };
  }

  const txns = applyColumnMapping(rows, suggested, fileName);
  if (txns.length === 0) {
    return {
      pending: {
        fileName,
        headers,
        sampleRows: rows.slice(0, 5),
        allRows: rows,
        suggested,
      },
    };
  }

  return { transactions: txns };
}

/**
 * Parses loosely pasted rows like:
 * 2026-11-03, NETFLIX.COM, -17.99
 * 11/03/2026    Spotify USA    $11.99
 */
export function parseFreeformLines(text: string, sourceFile = 'pasted-statement'): RawTransaction[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const txns: RawTransaction[] = [];
  let seq = 1;

  for (const line of lines) {
    const dateMatch = line.match(/(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/);
    const amtMatches = [...line.matchAll(/-?\$?\d{1,3}(?:,\d{3})*(?:\.\d{2})\b/g)];
    if (!amtMatches.length) continue;

    const rawAmt = amtMatches[amtMatches.length - 1][0];
    const parsedAmt = Math.abs(parseNumber(rawAmt) || 0);
    if (parsedAmt < 0.99) continue;

    let desc = line;
    if (dateMatch) desc = desc.replace(dateMatch[0], '');
    desc = desc.replace(rawAmt, '').replace(/[\t|,]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!desc) continue;

    const date = dateMatch ? parseDateToIso(dateMatch[0]) || '2026-12-01' : '2026-12-01';
    txns.push({
      id: `${sourceFile}-${seq++}`,
      date,
      description: desc,
      amount: Number(parsedAmt.toFixed(2)),
      sourceFile,
    });
  }

  return txns;
}
