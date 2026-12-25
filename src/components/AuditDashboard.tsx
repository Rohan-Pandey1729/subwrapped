import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AuditSummary,
  Cadence,
  Category,
  SubscriptionItem,
  TriageStatus,
} from '../lib/types';
import {
  cadenceLabel,
  fmtUsd,
  fmtUsdWhole,
} from '../lib/auditEngine';
import { generateCancelScript, safeExternalUrl } from '../lib/exporters';
import { CATEGORIES } from '../data/services';

interface AuditDashboardProps {
  subs: SubscriptionItem[];
  maybeRecurring: SubscriptionItem[];
  summary: AuditSummary;
  isSampleMode: boolean;
  onUpdateSub: (id: string, patch: Partial<SubscriptionItem>) => void;
  onKeepRemaining: () => void;
  onDeleteSub: (id: string) => void;
  onPromoteMaybe: (id: string) => void;
  onOpenAdd: () => void;
  onOpenQuickPick: () => void;
  onMergeCsv: (files: FileList) => void;
  onReplaceWithCsv: (files: FileList) => void;
  onStartFresh: () => void;
  onGoToWrapped: () => void;
  onNotify: (msg: string) => void;
}

type FilterMode = 'all' | 'alerts' | 'cancel' | 'keep' | 'undecided';
type SortMode = 'cost' | 'alerts' | 'renewal' | 'name';

export const AuditDashboard: React.FC<AuditDashboardProps> = ({
  subs,
  maybeRecurring,
  summary,
  isSampleMode,
  onUpdateSub,
  onKeepRemaining,
  onDeleteSub,
  onPromoteMaybe,
  onOpenAdd,
  onOpenQuickPick,
  onMergeCsv,
  onReplaceWithCsv,
  onStartFresh,
  onGoToWrapped,
  onNotify,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [sortBy, setSortBy] = useState<SortMode>('cost');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showMaybe, setShowMaybe] = useState(false);
  const [showAllAlerts, setShowAllAlerts] = useState(false);
  const mergeRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);

  const alertSubIds = useMemo(() => {
    const s = new Set<string>();
    for (const a of summary.alerts) {
      if (a.subId) s.add(a.subId);
    }
    return s;
  }, [summary.alerts]);

  const reviewedCount = summary.totalSubs - summary.undecidedCount;
  const reviewedPct = summary.totalSubs > 0 ? Math.round((reviewedCount / summary.totalSubs) * 100) : 0;

  const filteredSubs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = subs.filter((s) => {
      if (filter === 'alerts' && !alertSubIds.has(s.id) && !s.previousAmount) return false;
      if (filter === 'cancel' && s.triage !== 'cancel' && s.triage !== 'downgrade') return false;
      if (filter === 'keep' && s.triage !== 'keep') return false;
      if (filter === 'undecided' && s.triage !== 'undecided') return false;
      if (q && !s.name.toLowerCase().includes(q) && !s.category.toLowerCase().includes(q)) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'alerts') {
        const aHas = alertSubIds.has(a.id) || a.previousAmount !== undefined ? 1 : 0;
        const bHas = alertSubIds.has(b.id) || b.previousAmount !== undefined ? 1 : 0;
        if (bHas !== aHas) return bHas - aHas;
      } else if (sortBy === 'renewal') {
        const aR = a.nextRenewal || '9999-12-31';
        const bR = b.nextRenewal || '9999-12-31';
        if (aR !== bR) return aR < bR ? -1 : 1;
      } else if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      return b.annualEquiv - a.annualEquiv;
    });
  }, [subs, filter, sortBy, query, alertSubIds]);

  const jumpToSub = (subId: string) => {
    setFilter('all');
    setQuery('');
    setExpandedId(subId);
    setTimeout(() => {
      const el = document.getElementById(`sub-card-${subId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const copyScript = async (sub: SubscriptionItem, kind: 'cancel' | 'duplicate' | 'price-hike') => {
    const script = generateCancelScript(kind, sub.name, sub.amount, sub.previousAmount);
    try {
      await navigator.clipboard.writeText(script);
      onNotify(`Copied ${kind.replace('-', ' ')} email for ${sub.name}`);
    } catch {
      onNotify('Select the script in the 2027 Kit tab to copy.');
    }
  };

  return (
    <div>
      {/* Clear Sample Banner so users never mistake demo data for their own */}
      {isSampleMode && (
        <div className="sample-banner no-print" role="status">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
            <Sparkles size={16} color="var(--accent-warn)" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: '0.86rem' }}>
              <strong>Sample preview:</strong> Viewing fake 2026 data so you can try every button safely.
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <input
              ref={replaceRef}
              type="file"
              accept=".csv,text/csv"
              multiple
              className="sr-only"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onReplaceWithCsv(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => replaceRef.current?.click()}
            >
              <Upload size={13} />
              Upload My Real CSV
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onStartFresh}>
              Start Fresh
            </button>
          </div>
        </div>
      )}

      {/* Workspace Header */}
      <div className="workspace-header">
        <div>
          <p className="hero-kicker" style={{ marginBottom: 6 }}>
            {summary.totalTransactionsScanned > 0
              ? `${summary.totalTransactionsScanned} transactions scanned${summary.dateRange ? ` · ${summary.dateRange.start} to ${summary.dateRange.end}` : ''}`
              : `${summary.totalSubs} subscriptions tracked locally`}
          </p>
          <h1 className="workspace-title">Your 2026 Audit</h1>
          <p className="workspace-meta">
            <strong>{summary.personaTitle}</strong> — {summary.personaSubtitle}
          </p>
        </div>
        <div className="workspace-actions no-print">
          <input
            ref={mergeRef}
            type="file"
            accept=".csv,text/csv"
            multiple
            className="sr-only"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onMergeCsv(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => mergeRef.current?.click()}
          >
            <Upload size={14} />
            Merge CSV
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenQuickPick}>
            + Quick-Pick
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenAdd}>
            <Plus size={14} />
            Add Manual
          </button>
          <button type="button" className="btn btn-leak btn-sm" onClick={onGoToWrapped}>
            <ImageIcon size={14} />
            Make Wrapped Card
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <section className="kpi-strip" aria-label="Audit summary metrics">
        <div className="kpi-card">
          <p className="kpi-label">Annual Drain</p>
          <p className="kpi-value leak">{fmtUsdWhole(summary.activeAnnual)}</p>
          <p className="kpi-sub">{fmtUsd(summary.activeMonthly)}/mo across {summary.totalSubs} plans</p>
        </div>
        <div className="kpi-card is-save">
          <p className="kpi-label">2027 Saved (Live)</p>
          <p className="kpi-value save">{fmtUsdWhole(summary.savedAnnual)}</p>
          <p className="kpi-sub">
            {summary.cutCount} cut · {summary.downgradeCount} downgraded
          </p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">5-Yr Cost @ 7%</p>
          <p className="kpi-value">{fmtUsdWhole(summary.fiveYearOpportunity)}</p>
          <p className="kpi-sub">
            {summary.savedMonthly > 0
              ? `Keeping ${fmtUsdWhole(summary.fiveYearSaved)} invested`
              : 'If invested instead of autopay'}
          </p>
        </div>
        <div className="kpi-card is-grade">
          <p className="kpi-label">Leak Grade</p>
          <p className="kpi-value">{summary.grade}</p>
          <p className="kpi-sub">{summary.gradeLabel}</p>
        </div>
      </section>

      {/* Review Progress Bar */}
      {summary.totalSubs > 0 && (
        <div className="review-progress no-print" aria-label="Review progress">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
              {reviewedCount === summary.totalSubs
                ? `All ${summary.totalSubs} subscriptions reviewed — ready for your Wrapped card!`
                : `Reviewed ${reviewedCount} of ${summary.totalSubs} subscriptions (${reviewedPct}%)`}
            </span>
            {summary.undecidedCount > 0 && (
              <button
                type="button"
                className="text-link-btn"
                style={{ fontSize: '0.8rem' }}
                onClick={onKeepRemaining}
              >
                <CheckCheck size={14} />
                Mark {summary.undecidedCount} remaining as Keep
              </button>
            )}
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${reviewedPct}%` }} />
          </div>
        </div>
      )}

      {/* Leak Alerts */}
      {summary.alerts.length > 0 && (
        <section className="alerts-section" aria-label="Detected leak alerts">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <h2 className="alerts-header" style={{ margin: 0 }}>
              <AlertTriangle size={14} />
              {summary.alerts.length} Leak Alert{summary.alerts.length === 1 ? '' : 's'} Found
            </h2>
            {summary.alerts.length > 6 && (
              <button
                type="button"
                className="text-link-btn"
                style={{ fontSize: '0.8rem' }}
                onClick={() => setShowAllAlerts((v) => !v)}
              >
                {showAllAlerts ? 'Show top 6' : `Show all ${summary.alerts.length}`}
              </button>
            )}
          </div>
          <div className="alerts-grid">
            {(showAllAlerts ? summary.alerts : summary.alerts.slice(0, 6)).map((alert) => {
              const targetSub = alert.subId ? subs.find((s) => s.id === alert.subId) : undefined;
              return (
                <div key={alert.id} className={`alert-card ${alert.severity}`}>
                  <div className="alert-top">
                    <span className="alert-title">{alert.title}</span>
                    <span className="alert-impact">
                      {alert.type === 'duplicate' ? fmtUsd(alert.impactYearly) : `~${fmtUsdWhole(alert.impactYearly)}/yr`}
                    </span>
                  </div>
                  <p className="alert-detail">{alert.detail}</p>
                  {targetSub && (
                    <div className="alert-actions no-print">
                      <button
                        type="button"
                        className="alert-link-btn"
                        onClick={() => jumpToSub(targetSub.id)}
                      >
                        Jump to {targetSub.name} →
                      </button>
                      {alert.type === 'duplicate' && (
                        <button
                          type="button"
                          className="alert-link-btn"
                          onClick={() => copyScript(targetSub, 'duplicate')}
                        >
                          <Copy size={11} />
                          Copy refund email
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Toolbar */}
      <div className="toolbar no-print">
        <div className="filter-group">
          {(
            [
              ['all', `All (${subs.length})`],
              ['alerts', `Alerts (${subs.filter((s) => alertSubIds.has(s.id) || s.previousAmount !== undefined).length})`],
              ['cancel', `Cut / Trim (${summary.cutCount + summary.downgradeCount})`],
              ['keep', `Kept (${summary.keepCount})`],
              ['undecided', `Review (${summary.undecidedCount})`],
            ] as [FilterMode, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`filter-chip ${filter === key ? 'active' : ''}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <select
            id="audit-sort-select"
            aria-label="Sort subscriptions"
            className="sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
          >
            <option value="cost">Sort: Highest yearly</option>
            <option value="alerts">Sort: Alerts first</option>
            <option value="renewal">Sort: Next renewal</option>
            <option value="name">Sort: Name A–Z</option>
          </select>

          <div className="search-input-wrap">
            <Search size={14} />
            <input
              type="search"
              className="search-input"
              placeholder="Filter subscriptions..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Filter subscriptions"
            />
          </div>
        </div>
      </div>

      {/* Subscription List */}
      <div className="sub-list">
        {filteredSubs.length === 0 ? (
          <div className="step-card" style={{ textAlign: 'center', padding: 36 }}>
            <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
              No subscriptions match that filter.
            </p>
          </div>
        ) : (
          filteredSubs.map((sub) => {
            const isExpanded = expandedId === sub.id;
            const hasAlert = alertSubIds.has(sub.id);
            const safeCancelUrl = safeExternalUrl(sub.cancelUrl);
            const difficultyLabel =
              sub.difficulty === 'hard'
                ? 'Boss-fight cancel'
                : sub.difficulty === 'medium'
                ? '2–3 retention steps'
                : 'Easy online cancel';

            return (
              <article
                id={`sub-card-${sub.id}`}
                key={sub.id}
                className={`sub-row ${sub.triage === 'cancel' ? 'is-cancel' : ''} ${
                  sub.triage === 'keep' ? 'is-keep' : ''
                }`}
              >
                <div className="sub-row-main">
                  <div className="sub-name-block">
                    <div className="sub-title-line">
                      <span className="sub-name">{sub.name}</span>
                      <span className="sub-cat">{sub.category}</span>
                      {sub.previousAmount !== undefined && (
                        <span className="sub-flag-tag">
                          ↑ {fmtUsd(sub.previousAmount)} → {fmtUsd(sub.amount)}
                        </span>
                      )}
                      {hasAlert && sub.previousAmount === undefined && (
                        <span className="sub-flag-tag">Alert</span>
                      )}
                    </div>
                    <div className="sub-subline">
                      {sub.chargeCount > 1 ? `${sub.chargeCount} charges · ` : ''}
                      {sub.nextRenewal ? `Est. next: ${sub.nextRenewal}` : sub.cadence}
                      {sub.difficulty === 'hard' ? ' · Harder to cancel' : ''}
                    </div>
                  </div>

                  <div className="sub-price-block">
                    <div className="sub-price-main">
                      {fmtUsd(sub.amount)}
                      <span style={{ fontSize: '0.74rem', fontWeight: 500, color: 'var(--ink-muted)' }}>
                        {cadenceLabel(sub.cadence)}
                      </span>
                    </div>
                    <div className="sub-price-year">{fmtUsdWhole(sub.annualEquiv)}/yr</div>
                  </div>

                  <div className="triage-group no-print" role="group" aria-label={`Decision for ${sub.name}`}>
                    {(['keep', 'downgrade', 'cancel'] as TriageStatus[]).map((status) => (
                      <button
                        key={status}
                        type="button"
                        className={`triage-btn ${status} ${sub.triage === status ? 'active' : ''}`}
                        onClick={() =>
                          onUpdateSub(sub.id, {
                            triage: sub.triage === status ? 'undecided' : status,
                          })
                        }
                      >
                        {status === 'keep' ? 'Keep' : status === 'downgrade' ? 'Trim' : 'Cut'}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="sub-expand-btn no-print"
                    aria-expanded={isExpanded}
                    aria-label={isExpanded ? 'Collapse details' : 'Expand cancel playbook and edit'}
                    onClick={() => setExpandedId(isExpanded ? null : sub.id)}
                  >
                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                </div>

                {isExpanded && (
                  <div className="sub-drawer">
                    <div>
                      <p className="drawer-label">Cancel Playbook · {difficultyLabel}</p>
                      <p style={{ margin: 0, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                        {sub.cancelSteps || 'Manage inside the merchant billing settings or App Store.'}
                      </p>
                      {sub.darkPatternTip && (
                        <div className="cancel-tip-box">
                          <strong>Heads up:</strong> {sub.darkPatternTip}
                        </div>
                      )}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                        {safeCancelUrl && (
                          <a
                            href={safeCancelUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-primary btn-sm"
                          >
                            Direct Cancel Page
                            <ExternalLink size={13} />
                          </a>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => copyScript(sub, 'cancel')}
                        >
                          <Copy size={13} />
                          Copy Cancel Email
                        </button>
                        {sub.previousAmount !== undefined && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => copyScript(sub, 'price-hike')}
                          >
                            <Copy size={13} />
                            Rate-Hike Script
                          </button>
                        )}
                      </div>
                      {sub.rawDescriptions.length > 0 && (
                        <p
                          style={{
                            margin: '10px 0 0',
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.72rem',
                            color: 'var(--ink-muted)',
                          }}
                        >
                          Statement match: {sub.rawDescriptions[0]}
                        </p>
                      )}
                    </div>

                    <div>
                      <p className="drawer-label">Edit details</p>
                      <div className="inline-edit-grid">
                        <div className="field-group">
                          <label htmlFor={`amt-${sub.id}`}>Amount ($)</label>
                          <input
                            id={`amt-${sub.id}`}
                            type="number"
                            step="0.01"
                            min="0"
                            className="field-input"
                            value={sub.amount}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              if (Number.isFinite(val) && val >= 0 && val <= 25000) {
                                onUpdateSub(sub.id, { amount: val });
                              }
                            }}
                          />
                        </div>
                        <div className="field-group">
                          <label htmlFor={`cad-${sub.id}`}>Cycle</label>
                          <select
                            id={`cad-${sub.id}`}
                            className="field-input"
                            value={sub.cadence}
                            onChange={(e) => onUpdateSub(sub.id, { cadence: e.target.value as Cadence })}
                          >
                            <option value="weekly">Weekly</option>
                            <option value="biweekly">Biweekly</option>
                            <option value="monthly">Monthly</option>
                            <option value="quarterly">Quarterly</option>
                            <option value="annual">Annual</option>
                          </select>
                        </div>
                        <div className="field-group">
                          <label htmlFor={`cat-${sub.id}`}>Category</label>
                          <select
                            id={`cat-${sub.id}`}
                            className="field-input"
                            value={sub.category}
                            onChange={(e) => onUpdateSub(sub.id, { category: e.target.value as Category })}
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        </div>
                        <div className="field-group">
                          <label htmlFor={`ren-${sub.id}`}>Next renewal</label>
                          <input
                            id={`ren-${sub.id}`}
                            type="date"
                            className="field-input"
                            value={sub.nextRenewal || ''}
                            onChange={(e) => onUpdateSub(sub.id, { nextRenewal: e.target.value })}
                          />
                        </div>
                      </div>
                      {sub.triage === 'downgrade' && (
                        <div className="field-group" style={{ marginTop: 10 }}>
                          <label htmlFor={`down-${sub.id}`}>Target cheaper monthly price ($/mo)</label>
                          <input
                            id={`down-${sub.id}`}
                            type="number"
                            step="0.01"
                            min="0"
                            className="field-input"
                            value={sub.downgradeMonthly ?? Number((sub.monthlyEquiv * 0.5).toFixed(2))}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v) && v >= 0 && v <= 25000) {
                                onUpdateSub(sub.id, { downgradeMonthly: v });
                              }
                            }}
                          />
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--accent-leak)' }}
                          onClick={() => onDeleteSub(sub.id)}
                        >
                          <Trash2 size={13} />
                          Remove item
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Category Breakdown */}
      {summary.categoryTotals.length > 0 && (
        <section className="breakdown-card" aria-label="Spending by category">
          <p className="drawer-label" style={{ marginBottom: 4 }}>Where your recurring spend goes</p>
          <div className="cat-bars">
            {summary.categoryTotals.map((cat) => (
              <div key={cat.category} className="cat-bar-row">
                <span style={{ fontWeight: 600 }}>{cat.category}</span>
                <div className="cat-bar-track">
                  <div className="cat-bar-fill" style={{ width: `${Math.max(4, cat.pct)}%` }} />
                </div>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', textAlign: 'right' }}>
                  {fmtUsdWhole(cat.annual)}/yr
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Maybe Recurring (Filtered Noise) */}
      {maybeRecurring.length > 0 && (
        <section className="maybe-section no-print">
          <button
            type="button"
            className="maybe-header"
            onClick={() => setShowMaybe((v) => !v)}
            aria-expanded={showMaybe}
          >
            <div>
              <strong style={{ fontSize: '0.94rem' }}>
                Filtered out {maybeRecurring.length} likely non-subscription repeats
              </strong>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                Groceries, coffee runs, gas, and variable shopping — click to promote any real subscription.
              </p>
            </div>
            {showMaybe ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {showMaybe && (
            <div className="maybe-list">
              {maybeRecurring.map((m) => (
                <div key={m.id} className="maybe-row">
                  <div>
                    <strong>{m.name}</strong>
                    <span style={{ marginLeft: 8, fontSize: '0.78rem', color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
                      {m.chargeCount} charges · latest {fmtUsd(m.amount)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onPromoteMaybe(m.id)}
                  >
                    + Track as Sub
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
