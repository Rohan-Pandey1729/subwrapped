import React, { useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORIES } from '../data/services';
import type { Cadence, Category, SubscriptionItem } from '../lib/types';
import { cadenceMultiplierToMonthly } from '../lib/auditEngine';

interface AddSubscriptionModalProps {
  onClose: () => void;
  onAdd: (sub: SubscriptionItem) => void;
}

export const AddSubscriptionModal: React.FC<AddSubscriptionModalProps> = ({ onClose, onAdd }) => {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [cadence, setCadence] = useState<Cadence>('monthly');
  const [category, setCategory] = useState<Category>('Other');
  const [nextRenewal, setNextRenewal] = useState('2027-01-15');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!name.trim() || !Number.isFinite(num) || num <= 0) return;

    const monthlyEquiv = Number((num * cadenceMultiplierToMonthly(cadence)).toFixed(2));
    onAdd({
      id: `manual:${Date.now()}`,
      name: name.trim(),
      category,
      amount: Number(num.toFixed(2)),
      cadence,
      monthlyEquiv,
      annualEquiv: Number((monthlyEquiv * 12).toFixed(2)),
      confidence: 'high',
      source: 'manual',
      triage: 'undecided',
      nextRenewal,
      chargeCount: 1,
      chargeDates: ['2026-12-15'],
      chargeAmounts: [Number(num.toFixed(2))],
      rawDescriptions: [name.trim()],
      difficulty: 'medium',
      cancelSteps: 'Visit the merchant billing settings or your App Store / Google Play subscriptions.',
    });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-sub-title"
      onClick={onClose}
    >
      <div className="modal-panel narrow" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 id="add-sub-title">Add subscription</h2>
            <p>Track a bill, membership, or SaaS plan manually.</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field-group">
              <label htmlFor="manual-name">Service name</label>
              <input
                id="manual-name"
                type="text"
                required
                className="field-input"
                placeholder="e.g. Equinox, Cursor Pro, iCloud+"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="inline-edit-grid">
              <div className="field-group">
                <label htmlFor="manual-amount">Price (USD)</label>
                <input
                  id="manual-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  className="field-input"
                  placeholder="14.99"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label htmlFor="manual-cadence">Billing cycle</label>
                <select
                  id="manual-cadence"
                  className="field-input"
                  value={cadence}
                  onChange={(e) => setCadence(e.target.value as Cadence)}
                >
                  <option value="weekly">Weekly</option>
                  <option value="biweekly">Every 2 weeks</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="annual">Annual</option>
                </select>
              </div>
            </div>

            <div className="inline-edit-grid">
              <div className="field-group">
                <label htmlFor="manual-category">Category</label>
                <select
                  id="manual-category"
                  className="field-input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Category)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label htmlFor="manual-renewal">Next renewal</label>
                <input
                  id="manual-renewal"
                  type="date"
                  className="field-input"
                  value={nextRenewal}
                  onChange={(e) => setNextRenewal(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="modal-foot" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Add to Audit
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
