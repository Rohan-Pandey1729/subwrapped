import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Copy,
  FileDown,
  Lock,
  Printer,
  Sparkles,
} from 'lucide-react';
import type { AuditSummary, SubscriptionItem } from '../lib/types';
import { APP_CONFIG } from '../lib/config';
import { fmtUsd, fmtUsdWhole } from '../lib/auditEngine';
import {
  exportAuditCsv,
  exportRenewalCalendarIcs,
  generateCancelScript,
  safeExternalUrl,
} from '../lib/exporters';

interface ResetKitViewProps {
  summary: AuditSummary;
  subs: SubscriptionItem[];
  proUnlocked: boolean;
  onNotify: (msg: string) => void;
}

export const ResetKitView: React.FC<ResetKitViewProps> = ({
  summary,
  subs,
  proUnlocked,
  onNotify,
}) => {
  const [pledgeName, setPledgeName] = useState('');
  const [noBuyRule, setNoBuyRule] = useState('No new subscriptions without a 7-day wait & canceling one old plan.');
  const [scriptSubId, setScriptSubId] = useState(subs[0]?.id || '');
  const [scriptKind, setScriptKind] = useState<'cancel' | 'duplicate' | 'price-hike'>('cancel');

  const selectedSub = subs.find((s) => s.id === scriptSubId) || subs[0];
  const scriptText = selectedSub
    ? generateCancelScript(scriptKind, selectedSub.name, selectedSub.amount, selectedSub.previousAmount)
    : '';

  const actionList = subs.filter((s) => s.triage === 'cancel' || s.triage === 'downgrade');
  const safeCheckoutUrl = safeExternalUrl(APP_CONFIG.proCheckoutUrl);
  const checkoutLive = Boolean(safeCheckoutUrl);

  const handleCopyScript = async () => {
    if (!scriptText) return;
    try {
      await navigator.clipboard.writeText(scriptText);
      onNotify('Dispute / cancel email copied!');
    } catch {
      onNotify('Highlight the script box and press Cmd/Ctrl+C.');
    }
  };

  return (
    <div>
      <div className="workspace-header no-print">
        <div>
          <p className="hero-kicker" style={{ marginBottom: 6 }}>
            Turn Insights Into Real Dollars Kept
          </p>
          <h1 className="workspace-title">2027 Money Reset Kit</h1>
          <p className="workspace-meta">
            Export renewal calendar alerts, clean CSV backups, printable checklists, and dispute scripts—all locally.
          </p>
        </div>
      </div>

      <div className="kit-grid">
        {/* Founding Launch / One-Time Pro Pack Banner */}
        <section className="pro-banner no-print" aria-label="2027 Reset Pack pricing">
          <div>
            <p className="hero-kicker" style={{ color: '#F08C79', marginBottom: 8 }}>
              {proUnlocked
                ? 'Unlocked · Thank You For Supporting SubWrapped'
                : checkoutLive
                ? 'One-Time Purchase · No Subscription'
                : 'Founding Launch Week · All Tools Unlocked'}
            </p>
            <h2>
              {proUnlocked
                ? 'Your 2027 Reset Pack is unlocked.'
                : 'A subscription killer shouldn’t bill you monthly.'}
            </h2>
            <p>
              {proUnlocked
                ? 'Every export below is saved and ready to download on this device—thank you for helping keep SubWrapped independent and privacy-first!'
                : checkoutLive
                ? 'Support independent development and grab the complete 2027 Reset Pack once: full multi-renewal .ics calendar guard, printable PDF action checklist, clean CSV backup, and every Wrapped theme.'
                : 'During our Dec 25 → Jan 2027 founding launch, every export below is free to try. Keep it bookmarked—and share your Wrapped card with a friend if it saved you money.'}
            </p>
          </div>
          <div className="pro-price-box">
            <div className="pro-price">
              {proUnlocked ? '✓' : checkoutLive ? `$${APP_CONFIG.proPriceUsd}` : '$0'}
              <small>
                {proUnlocked
                  ? 'reset pack unlocked'
                  : checkoutLive
                  ? 'one-time · forever'
                  : 'founding preview (reg. $9)'}
              </small>
            </div>
            {proUnlocked ? (
              <span
                className="btn btn-save"
                style={{ cursor: 'default' }}
              >
                <CheckCircle2 size={15} />
                Unlocked
              </span>
            ) : checkoutLive && safeCheckoutUrl ? (
              <a
                href={safeCheckoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-leak"
              >
                <Sparkles size={15} />
                Get Reset Pack
              </a>
            ) : (
              <button
                type="button"
                className="btn btn-leak"
                onClick={() => onNotify('All exports are unlocked right now — scroll down to download!')}
              >
                <CheckCircle2 size={15} />
                Unlocked For You
              </button>
            )}
          </div>
        </section>

        {/* Calendar Renewal Guard */}
        <article className="kit-card no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent-save)' }}>
            <Calendar size={18} />
            <span className="drawer-label" style={{ margin: 0, color: 'var(--accent-save)' }}>
              Zero-Server Alerts
            </span>
          </div>
          <h3>2027 Renewal Guard (.ics)</h3>
          <p>
            Drops recurring reminders into Apple Calendar, Google Calendar, or Outlook <strong>3 days before</strong>{' '}
            every kept subscription bills—with the direct cancel link inside the event note.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
            <button
              id="export-ics-all-btn"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                exportRenewalCalendarIcs(subs, false);
                onNotify('Downloaded full 2027 renewals .ics calendar!');
              }}
            >
              <FileDown size={14} />
              Download All Kept (.ics)
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                exportRenewalCalendarIcs(subs, true);
                onNotify('Downloaded next renewal reminder (.ics).');
              }}
            >
              Next 1 Only
            </button>
          </div>
        </article>

        {/* CSV & Printable PDF */}
        <article className="kit-card no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ink-primary)' }}>
            <Printer size={18} />
            <span className="drawer-label" style={{ margin: 0 }}>
              Portable Backups
            </span>
          </div>
          <h3>Spreadsheet &amp; Printable Checklist</h3>
          <p>
            Export your cleaned audit as a tidy CSV for Notion/Sheets/Excel, or print this page to PDF
            to check off your cut list with a real pen this weekend.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
            <button
              id="export-csv-btn"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                exportAuditCsv(subs);
                onNotify('Exported subwrapped-2027-reset.csv');
              }}
            >
              <FileDown size={14} />
              Export Audit CSV
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={14} />
              Print / Save PDF
            </button>
          </div>
        </article>

        {/* Cancellation / Dispute Email Generator */}
        <article className="kit-card no-print" style={{ gridColumn: '1 / -1' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ marginBottom: 4 }}>Cancellation &amp; Refund Email Generator</h3>
              <p>Firm, polite scripts for boss-fight gyms, sneaky price hikes, and double charges.</p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, width: '100%', maxWidth: 540 }}>
              <select
                className="field-input"
                style={{ flex: '1 1 180px' }}
                aria-label="Choose subscription for email script"
                value={selectedSub?.id || ''}
                onChange={(e) => setScriptSubId(e.target.value)}
              >
                {subs.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({fmtUsd(s.amount)})</option>
                ))}
              </select>
              <select
                className="field-input"
                style={{ flex: '1 1 160px' }}
                aria-label="Choose script type"
                value={scriptKind}
                onChange={(e) => setScriptKind(e.target.value as 'cancel' | 'duplicate' | 'price-hike')}
              >
                <option value="cancel">Immediate Cancel</option>
                <option value="duplicate">Duplicate Charge Refund</option>
                <option value="price-hike">Price-Hike Pushback</option>
              </select>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleCopyScript}>
                <Copy size={14} />
                Copy Email
              </button>
            </div>
          </div>
          {scriptText && <div className="script-preview">{scriptText}</div>}
        </article>

        {/* Printable 2027 No-Buy / Low-Buy Contract */}
        <article className="pact-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <p className="hero-kicker" style={{ marginBottom: 6 }}>Printable Artifact · 2027</p>
              <h2 className="pact-title">My 2027 Subscription Pact</h2>
            </div>
            <span className="trust-item" style={{ color: 'var(--ink-muted)', fontSize: '0.78rem' }}>
              <Lock size={13} />
              Stored only in your browser
            </span>
          </div>

          <div className="pact-stats">
            <div>
              <p className="kpi-label">2026 Annual Burn</p>
              <p className="kpi-value leak">{fmtUsdWhole(summary.activeAnnual)}</p>
            </div>
            <div>
              <p className="kpi-label">2027 Target Savings</p>
              <p className="kpi-value save">{fmtUsdWhole(summary.savedAnnual)}</p>
            </div>
            <div>
              <p className="kpi-label">5-Yr Wealth Reclaimed</p>
              <p className="kpi-value">{fmtUsdWhole(summary.fiveYearSaved)}</p>
            </div>
          </div>

          <div className="inline-edit-grid no-print" style={{ marginBottom: 18 }}>
            <div className="field-group">
              <label htmlFor="pact-name">Signed by</label>
              <input
                id="pact-name"
                type="text"
                className="field-input"
                placeholder="Your name (stays local)"
                value={pledgeName}
                onChange={(e) => setPledgeName(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label htmlFor="pact-rule">My #1 2027 Low-Buy Rule</label>
              <input
                id="pact-rule"
                type="text"
                className="field-input"
                value={noBuyRule}
                onChange={(e) => setNoBuyRule(e.target.value)}
              />
            </div>
          </div>

          <p style={{ margin: '0 0 12px', fontSize: '0.96rem', lineHeight: 1.65 }}>
            I, <strong>{pledgeName || '________________'}</strong>, commit to auditing my autopay
            charges once per quarter in 2027 and following my rule:{' '}
            <em>“{noBuyRule}”</em>
          </p>

          {actionList.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <p className="drawer-label">Action Checklist — Cut or Trim This Weekend ({actionList.length})</p>
              <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {actionList.map((s) => {
                  const targetMonthly =
                    s.triage === 'downgrade'
                      ? s.downgradeMonthly !== undefined
                        ? s.downgradeMonthly
                        : s.monthlyEquiv * 0.5
                      : 0;
                  const reclaimedYearly = Math.max(0, (s.monthlyEquiv - targetMonthly) * 12);
                  return (
                    <li key={s.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontFamily: 'var(--font-mono)', fontSize: '0.84rem', borderBottom: '1px dotted var(--border-dashed)', paddingBottom: 6 }}>
                      <span>
                        ☐ {s.name}
                        <span style={{ color: 'var(--ink-muted)', marginLeft: 6, fontSize: '0.72rem' }}>
                          ({s.triage === 'downgrade' ? 'Trim' : 'Cancel'})
                        </span>
                      </span>
                      <span style={{ whiteSpace: 'nowrap' }}>{fmtUsdWhole(reclaimedYearly)}/yr reclaimed</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </article>
      </div>
    </div>
  );
};
