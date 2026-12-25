import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCsvText, parseNumber, parseDateToIso } from '../src/lib/csvParser';
import { detectSubscriptionsFromTransactions, buildAuditSummary, fiveYearCompound } from '../src/lib/auditEngine';
import { sanitizeCsvCell, safeExternalUrl } from '../src/lib/exporters';
import { buildSampleStatement } from '../src/data/sampleStatement';

test('Chase CSV (negative charges) parses and ignores payments', () => {
  const csv = [
    'Transaction Date,Description,Amount',
    '11/03/2026,NETFLIX.COM *884,-15.49',
    '12/03/2026,NETFLIX.COM *884,-17.99',
    '12/04/2026,Payment Thank You - Web,500.00',
    '12/05/2026,TRADER JOE S #142,-65.10',
  ].join('\n');

  const res = parseCsvText(csv, 'chase.csv');
  assert.ok(res.transactions, 'expected transactions');
  assert.equal(res.transactions.length, 3);
  const audit = detectSubscriptionsFromTransactions(res.transactions);
  assert.equal(audit.confirmed.length, 1);
  assert.equal(audit.confirmed[0].name, 'Netflix');
  assert.equal(audit.confirmed[0].previousAmount, 15.49);
  assert.equal(audit.confirmed[0].amount, 17.99);
});

test('Amex CSV (positive charges) detects duplicate charge within 5 days', () => {
  const csv = [
    'Date,Description,Amount',
    '2026-11-11,OPENAI *CHATGPT SUBSCR,20.00',
    '2026-11-13,OPENAI *CHATGPT SUBSCR,20.00',
    '2026-12-11,OPENAI *CHATGPT SUBSCR,20.00',
  ].join('\n');

  const res = parseCsvText(csv, 'amex.csv');
  assert.ok(res.transactions);
  const audit = detectSubscriptionsFromTransactions(res.transactions);
  assert.equal(audit.duplicates.length, 1);
  assert.equal(audit.duplicates[0].impactYearly, 20);
});

test('Split Debit/Credit CSV works accurately', () => {
  const csv = [
    'Date,Description,Debit,Credit',
    '01/05/2026,SPOTIFY USA,11.99,',
    '02/05/2026,SPOTIFY USA,11.99,',
    '02/06/2026,PAYROLL DEPOSIT,,3200.00',
  ].join('\n');

  const res = parseCsvText(csv, 'split.csv');
  assert.ok(res.transactions);
  assert.equal(res.transactions.length, 2);
  const audit = detectSubscriptionsFromTransactions(res.transactions);
  assert.equal(audit.confirmed[0].name, 'Spotify Premium');
});

test('EU comma decimals and parenthesized negatives parse cleanly', () => {
  assert.equal(parseNumber('1.234,56'), 1234.56);
  assert.equal(parseNumber('14,99'), 14.99);
  assert.equal(parseNumber('(49.99)'), -49.99);
  assert.equal(parseDateToIso('25/12/2026'), '2026-12-25');
});

test('Sample statement yields exact audit totals and filters noise', () => {
  const txns = buildSampleStatement();
  assert.equal(txns.length, 228);
  const audit = detectSubscriptionsFromTransactions(txns);
  assert.equal(audit.confirmed.length, 14);
  assert.equal(audit.duplicates.length, 1);
  assert.ok(audit.maybeRecurring.length >= 3, 'groceries/coffee/gas should be filtered out');
  const summary = buildAuditSummary(audit.confirmed, audit.duplicates, txns.length, audit.dateRange);
  assert.equal(Math.round(summary.activeAnnual), 3054);
  assert.equal(summary.grade, 'F');
  assert.equal(fiveYearCompound(summary.activeMonthly), 18220);
});

test('CSV formula injection neutralization (CWE-1236)', () => {
  assert.equal(sanitizeCsvCell('=CMD|"/c calc"!A0'), '"\'=CMD|""/c calc""!A0"');
  assert.equal(sanitizeCsvCell('+1+1'), '"\'+1+1"');
  assert.equal(sanitizeCsvCell('-500'), '"\'-500"');
  assert.equal(sanitizeCsvCell('@SUM(A1)'), '"\'@SUM(A1)"');
  assert.equal(sanitizeCsvCell('Netflix'), '"Netflix"');
});

test('External URL allowlist permits only https:', () => {
  assert.equal(safeExternalUrl('https://www.netflix.com/cancelplan'), 'https://www.netflix.com/cancelplan');
  assert.equal(safeExternalUrl('javascript:alert(1)'), undefined);
  assert.equal(safeExternalUrl('data:text/html,<script>alert(1)</script>'), undefined);
  assert.equal(safeExternalUrl('http://insecure.example.com'), undefined);
  assert.equal(safeExternalUrl('not-a-url'), undefined);
});
