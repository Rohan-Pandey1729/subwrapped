import React from 'react';
import { CheckCircle2, ExternalLink, Lock, ShieldCheck, Trash2, X } from 'lucide-react';
import { APP_CONFIG } from '../lib/config';

interface PrivacyModalProps {
  hasData: boolean;
  onClose: () => void;
  onWipeData: () => void;
}

export const PrivacyModal: React.FC<PrivacyModalProps> = ({ hasData, onClose, onWipeData }) => {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      onClick={onClose}
    >
      <div className="modal-panel narrow" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 id="privacy-modal-title">100% On-Device Privacy</h2>
            <p>How SubWrapped protects your bank statements—and how you can prove it yourself.</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="security-proof-box">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 6 }}>
              <ShieldCheck size={17} color="var(--accent-save)" />
              Browser-Enforced Lock: <code style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>connect-src 'none'</code>
            </div>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
              SubWrapped ships with a strict Content Security Policy that tells your browser to <strong>block all outbound API or upload requests</strong>. Even if someone wanted to send your CSV to a server, the browser refuses.
            </p>
          </div>

          <ul className="security-checklist">
            <li>
              <CheckCircle2 size={15} />
              <span><strong>Zero uploads, zero servers, zero database.</strong> CSV files are read strictly in memory using your browser’s File API.</span>
            </li>
            <li>
              <CheckCircle2 size={15} />
              <span><strong>Zero bank logins.</strong> Never asks for Plaid credentials, account numbers, or passwords.</span>
            </li>
            <li>
              <CheckCircle2 size={15} />
              <span><strong>No tracking scripts or ad pixels.</strong> Only Google Fonts are loaded to render receipt typography.</span>
            </li>
            <li>
              <CheckCircle2 size={15} />
              <span><strong>Safe spreadsheet exports.</strong> Exported CSVs sanitize formula characters (<code>= + - @</code>) to protect Excel &amp; Sheets.</span>
            </li>
            <li>
              <Lock size={15} />
              <span><strong>Verify in 5 seconds:</strong> Press <code>F12</code> → <em>Network</em> tab, drop a CSV, and watch <strong>0 bytes</strong> leave your machine—or turn off Wi-Fi and run the whole audit offline!</span>
            </li>
          </ul>
        </div>

        <div className="modal-foot" style={{ justifyContent: 'space-between' }}>
          <a
            href={APP_CONFIG.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="text-link-btn"
          >
            Audit source code on GitHub
            <ExternalLink size={13} />
          </a>
          <div style={{ display: 'flex', gap: 8 }}>
            {hasData && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ color: 'var(--accent-leak)' }}
                onClick={() => {
                  onWipeData();
                  onClose();
                }}
              >
                <Trash2 size={13} />
                Wipe Data
              </button>
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
              Got it
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
