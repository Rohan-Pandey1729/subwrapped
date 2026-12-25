import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { ColumnMapping, PendingCsvImport } from '../lib/types';

interface ColumnMapperModalProps {
  pending: PendingCsvImport;
  onCancel: () => void;
  onConfirm: (mapping: ColumnMapping) => void;
}

export const ColumnMapperModal: React.FC<ColumnMapperModalProps> = ({
  pending,
  onCancel,
  onConfirm,
}) => {
  const [mapping, setMapping] = useState<ColumnMapping>(pending.suggested);
  const useSplit = Boolean(mapping.debitCol && mapping.creditCol);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mapper-title"
      onClick={onCancel}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 id="mapper-title">Match columns for {pending.fileName}</h2>
            <p>Your bank uses custom headers. Confirm which columns hold Date, Merchant, and Amount.</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="inline-edit-grid" style={{ marginBottom: 16 }}>
            <div className="field-group">
              <label htmlFor="map-date">Date column</label>
              <select
                id="map-date"
                className="field-input"
                value={mapping.dateCol}
                onChange={(e) => setMapping({ ...mapping, dateCol: e.target.value })}
              >
                {pending.headers.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label htmlFor="map-desc">Merchant / Description column</label>
              <select
                id="map-desc"
                className="field-input"
                value={mapping.descCol}
                onChange={(e) => setMapping({ ...mapping, descCol: e.target.value })}
              >
                {pending.headers.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>

            {!useSplit ? (
              <div className="field-group">
                <label htmlFor="map-amt">Amount column</label>
                <select
                  id="map-amt"
                  className="field-input"
                  value={mapping.amountCol || ''}
                  onChange={(e) => setMapping({ ...mapping, amountCol: e.target.value })}
                >
                  {pending.headers.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div className="field-group">
                  <label htmlFor="map-debit">Debit / Spend column</label>
                  <select
                    id="map-debit"
                    className="field-input"
                    value={mapping.debitCol || ''}
                    onChange={(e) => setMapping({ ...mapping, debitCol: e.target.value })}
                  >
                    {pending.headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="map-credit">Credit / Deposit column</label>
                  <select
                    id="map-credit"
                    className="field-input"
                    value={mapping.creditCol || ''}
                    onChange={(e) => setMapping({ ...mapping, creditCol: e.target.value })}
                  >
                    {pending.headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {!useSplit && (
              <div className="field-group">
                <label htmlFor="map-sign">How are charges signed?</label>
                <select
                  id="map-sign"
                  className="field-input"
                  value={mapping.invertSigns ? 'negative' : 'positive'}
                  onChange={(e) => setMapping({ ...mapping, invertSigns: e.target.value === 'negative' })}
                >
                  <option value="negative">Negative numbers (e.g. -15.99 — Chase/BoA)</option>
                  <option value="positive">Positive numbers (e.g. 15.99 — Amex/Apple Card)</option>
                </select>
              </div>
            )}
          </div>

          <p className="drawer-label">Preview (first {pending.sampleRows.length} rows)</p>
          <div className="compare-table-wrap">
            <table className="compare-table" style={{ fontSize: '0.78rem' }}>
              <thead>
                <tr>
                  {pending.headers.slice(0, 5).map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pending.sampleRows.map((row, idx) => (
                  <tr key={idx}>
                    {pending.headers.slice(0, 5).map((h) => (
                      <td key={h}>{row[h]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="modal-foot">
          <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
            {pending.allRows.length} rows ready to scan locally
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={() => onConfirm(mapping)}>
              Run Local Audit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
