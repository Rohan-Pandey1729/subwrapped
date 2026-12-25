import React, { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { CATEGORIES, SERVICE_CATALOG } from '../data/services';
import type { Category, ServiceCatalogItem, SubscriptionItem } from '../lib/types';
import { fmtUsd } from '../lib/auditEngine';

interface QuickPickModalProps {
  existingIds: Set<string>;
  onClose: () => void;
  onConfirm: (items: SubscriptionItem[]) => void;
}

export const QuickPickModal: React.FC<QuickPickModalProps> = ({
  existingIds,
  onClose,
  onConfirm,
}) => {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeCat, setActiveCat] = useState<'All' | Category>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SERVICE_CATALOG.filter((s) => {
      if (activeCat !== 'All' && s.category !== activeCat) return false;
      if (q && !s.name.toLowerCase().includes(q) && !s.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activeCat, query]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedItems = SERVICE_CATALOG.filter((s) => selected.has(s.id));
  const monthlyTotal = selectedItems.reduce((sum, s) => sum + s.typicalMonthly, 0);

  const handleConfirm = () => {
    const mapped: SubscriptionItem[] = selectedItems.map((svc: ServiceCatalogItem) => ({
      id: `cat:${svc.id}`,
      name: svc.name,
      canonicalId: svc.id,
      category: svc.category,
      amount: svc.typicalMonthly,
      cadence: 'monthly',
      monthlyEquiv: svc.typicalMonthly,
      annualEquiv: Number((svc.typicalMonthly * 12).toFixed(2)),
      confidence: 'high',
      source: 'quickpick',
      triage: 'undecided',
      nextRenewal: '2027-01-15',
      chargeCount: 1,
      chargeDates: ['2026-12-15'],
      chargeAmounts: [svc.typicalMonthly],
      rawDescriptions: [svc.name],
      cancelUrl: svc.cancelUrl,
      difficulty: svc.difficulty,
      cancelSteps: svc.cancelSteps,
      darkPatternTip: svc.darkPatternTip,
    }));
    onConfirm(mapped);
  };

  const visibleCats = ['All', ...CATEGORIES.filter((c) => c !== 'Finance & Bills' && c !== 'Other')] as const;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quickpick-title"
      onClick={onClose}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 id="quickpick-title">60-Second Subscription Quick-Pick</h2>
            <p>Tap every service you pay for. You can tweak exact prices &amp; annual billing next.</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 12 }}>
            <div className="search-input-wrap" style={{ flex: 1 }}>
              <Search size={15} />
              <input
                type="search"
                className="search-input"
                placeholder="Search Netflix, ChatGPT, Equinox..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search subscriptions"
              />
            </div>
          </div>

          <div className="filter-group">
            {visibleCats.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-chip ${activeCat === cat ? 'active' : ''}`}
                onClick={() => setActiveCat(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="quickpick-grid">
            {filtered.map((svc) => {
              const isPicked = selected.has(svc.id);
              const alreadyAdded = existingIds.has(`cat:${svc.id}`);
              return (
                <button
                  key={svc.id}
                  type="button"
                  disabled={alreadyAdded}
                  className={`pick-tile ${isPicked ? 'selected' : ''}`}
                  onClick={() => toggle(svc.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                    <span className="pick-tile-name">{svc.name}</span>
                    {(isPicked || alreadyAdded) && <Check size={14} />}
                  </div>
                  <span className="pick-tile-meta">
                    {alreadyAdded ? 'Already added' : `~${fmtUsd(svc.typicalMonthly)}/mo · ${svc.category}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="modal-foot">
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem' }}>
            <strong>{selected.size}</strong> selected · est.{' '}
            <strong style={{ color: 'var(--accent-leak)' }}>{fmtUsd(monthlyTotal)}/mo</strong> (
            {fmtUsd(monthlyTotal * 12, 0)}/yr)
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              Cancel
            </button>
            <button
              id="quickpick-confirm-btn"
              type="button"
              className="btn btn-primary"
              disabled={selected.size === 0}
              onClick={handleConfirm}
            >
              Build My Audit ({selected.size})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
