import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  Lock,
  Sparkles,
  Upload,
} from 'lucide-react';

import { BankGuideDrawer } from './BankGuideDrawer';

interface LandingViewProps {
  onFilesSelected: (files: FileList) => void;
  onPasteSubmit: (text: string) => void;
  onOpenQuickPick: () => void;
  onLoadSample: () => void;
  onDownloadSampleCsv: () => void;
  hasExistingAudit: boolean;
  onResumeAudit: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  onFilesSelected,
  onPasteSubmit,
  onOpenQuickPick,
  onLoadSample,
  onDownloadSampleCsv,
  hasExistingAudit,
  onResumeAudit,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  return (
    <div>
      {/* Editorial Hero */}
      <section className="hero" aria-labelledby="hero-heading">
        <div>
          <p className="hero-kicker">2026 Year-End Audit · Zero Bank Login</p>
          <h1 id="hero-heading" className="hero-title">
            See how much you <em>leaked</em> in 2026.
          </h1>
          <p className="hero-subtitle">
            Drop any bank or credit card CSV—or tap the subscriptions you recognize. SubWrapped spots
            sneaky price hikes, duplicate charges, and forgotten renewals privately inside your
            browser, then prints a shareable Wrapped receipt for your 2027 reset.
          </p>

          {/* Dropzone */}
          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              id="csv-file-input"
              type="file"
              accept=".csv,text/csv"
              multiple
              className="sr-only"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onFilesSelected(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <div className="dropzone-inner">
              <div className="dropzone-row">
                <div className="dropzone-icon" aria-hidden="true">
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <p className="dropzone-title">Drop one or more bank / card CSV statements</p>
                  <p className="dropzone-hint">
                    Works with Chase, Amex, Capital One, BoA, Citi, Apple Card, Mercury, Revolut &amp; more.
                  </p>
                </div>
              </div>

              <div className="hero-actions">
                <button
                  id="upload-csv-btn"
                  type="button"
                  className="btn btn-primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={16} />
                  Upload CSV Statement
                </button>
                <button
                  id="quickpick-btn"
                  type="button"
                  className="btn btn-secondary"
                  onClick={onOpenQuickPick}
                >
                  Tap My Subscriptions (60s)
                </button>
                {hasExistingAudit && (
                  <button
                    id="resume-audit-btn"
                    type="button"
                    className="btn btn-save"
                    onClick={onResumeAudit}
                  >
                    Resume Saved Audit
                    <ArrowRight size={15} />
                  </button>
                )}
              </div>
            </div>

            {showPaste && (
              <div className="paste-drawer">
                <label htmlFor="paste-statement-input" className="drawer-label">
                  Paste rows from your bank portal or spreadsheet
                </label>
                <textarea
                  id="paste-statement-input"
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={'2026-11-03  NETFLIX.COM  -17.99\n2026-11-07  SPOTIFY USA  -11.99\n2026-11-11  OPENAI *CHATGPT  -20.00'}
                />
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <button
                    id="analyze-paste-btn"
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={!pasteText.trim()}
                    onClick={() => {
                      onPasteSubmit(pasteText);
                      setPasteText('');
                      setShowPaste(false);
                    }}
                  >
                    Scan Pasted Rows
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowPaste(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="hero-micro-links">
            <button
              id="try-sample-btn"
              type="button"
              className="text-link-btn"
              onClick={onLoadSample}
            >
              <Sparkles size={14} />
              Try live 2026 sample statement
            </button>
            <button
              id="toggle-paste-btn"
              type="button"
              className="text-link-btn"
              onClick={() => setShowPaste((v) => !v)}
            >
              <ClipboardPaste size={14} />
              Paste statement rows instead
            </button>
          </div>

          <BankGuideDrawer onDownloadSampleCsv={onDownloadSampleCsv} />

          <div className="hero-trust-strip">
            <span className="trust-item">
              <Lock size={14} />
              Zero uploads — parsed in memory
            </span>
            <span className="trust-item">
              <CheckCircle2 size={14} />
              No account or Plaid login required
            </span>
            <span className="trust-item">
              <CheckCircle2 size={14} />
              Free audit &amp; shareable receipt
            </span>
          </div>
        </div>

        {/* Hero Right: Tactile Sample Thermal Receipt */}
        <div className="receipt-stage" aria-label="Sample SubWrapped thermal receipt preview">
          <div className="thermal-receipt">
            <div className="receipt-head">
              <p className="receipt-brand">SUBWRAPPED</p>
              <p className="receipt-meta">2026 AUTOPAY AUTOPSY · SAMPLE</p>
              <p className="receipt-meta">228 TXNS SCANNED · 12 MONTHS</p>
              <span className="receipt-stamp">Grade F · Code-red</span>
            </div>

            <div className="receipt-lines">
              <div className="receipt-line">
                <div>
                  <span className="receipt-line-name">ADOBE CREATIVE CLOUD</span>
                  <span className="receipt-line-flag">High burn · Boss-fight cancel</span>
                </div>
                <span className="receipt-line-amt">$59.99/mo</span>
              </div>
              <div className="receipt-line">
                <div>
                  <span className="receipt-line-name">OPENAI *CHATGPT PLUS</span>
                  <span className="receipt-line-flag">Duplicate charge in Nov!</span>
                </div>
                <span className="receipt-line-amt">$20.00/mo</span>
              </div>
              <div className="receipt-line">
                <div>
                  <span className="receipt-line-name">NETFLIX.COM</span>
                  <span className="receipt-line-flag">↑ Hiked $15.49 → $17.99</span>
                </div>
                <span className="receipt-line-amt">$17.99/mo</span>
              </div>
              <div className="receipt-line">
                <div>
                  <span className="receipt-line-name">NYTIMES DIGITAL</span>
                  <span className="receipt-line-flag">↑ Intro $4.00 → $17.00</span>
                </div>
                <span className="receipt-line-amt">$17.00/mo</span>
              </div>
              <div className="receipt-line">
                <div>
                  <span className="receipt-line-name">MASTERCLASS ANNUAL</span>
                  <span className="receipt-line-flag">Annual lump-sum shock</span>
                </div>
                <span className="receipt-line-amt">$180.00/yr</span>
              </div>
            </div>

            <div className="receipt-total-block">
              <div className="receipt-line">
                <span>ACTIVE PLANS</span>
                <span>14 recurring</span>
              </div>
              <div className="receipt-line">
                <span>5-YR INVESTED COST</span>
                <span>$18,220</span>
              </div>
              <div className="receipt-grand">
                <span>ANNUAL DRAIN</span>
                <span className="leak-num">$3,054/yr</span>
              </div>
            </div>

            <div className="receipt-barcode" aria-hidden="true" />
            <p className="receipt-foot">subwrapped.vercel.app · keep your cash</p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="landing-section" aria-labelledby="how-heading">
        <p className="section-eyebrow">How it works</p>
        <h2 id="how-heading" className="section-heading">
          One sitting. No bank passwords. Clear savings.
        </h2>
        <div className="steps-grid">
          <article className="step-card">
            <span className="step-num">01 / IMPORT OR TAP</span>
            <h3>Bring your own statement</h3>
            <p>
              Export a CSV from your bank or card app—we auto-detect Chase, Amex, Capital One, BoA,
              Apple Card, and more. Don’t want to export? Tap your subscriptions in 60 seconds.
            </p>
          </article>
          <article className="step-card">
            <span className="step-num">02 / SPOT THE LEAKS</span>
            <h3>Catch what quietly grew</h3>
            <p>
              Our local engine filters groceries and coffee noise to isolate recurring bills, price
              hikes, double charges, overlapping AI/streaming apps, and your 5-year opportunity cost.
            </p>
          </article>
          <article className="step-card">
            <span className="step-num">03 / CUT &amp; WRAP</span>
            <h3>Cancel fast &amp; share the reset</h3>
            <p>
              Mark Keep, Downgrade, or Cut using direct cancel links and dispute email scripts.
              Download a high-res Wrapped receipt (with a privacy toggle to hide exact dollars).
            </p>
          </article>
        </div>
      </section>

      {/* Honest comparison */}
      <section className="landing-section" aria-labelledby="compare-heading">
        <p className="section-eyebrow">Why SubWrapped</p>
        <h2 id="compare-heading" className="section-heading">
          A subscription audit shouldn’t charge you a subscription.
        </h2>
        <div className="compare-table-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th>What matters</th>
                <th className="highlight-col">SubWrapped</th>
                <th>Rocket Money / Bank Apps</th>
                <th>Manual Spreadsheet</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Requires bank login (Plaid)</td>
                <td className="highlight-col">Never — 100% local CSV</td>
                <td>Yes — mandatory</td>
                <td>No</td>
              </tr>
              <tr>
                <td>Price</td>
                <td className="highlight-col">Free audit ($9 one-time Reset Pack)</td>
                <td>$6–$12/mo + 30–60% cut</td>
                <td>Free</td>
              </tr>
              <tr>
                <td>Catches price hikes &amp; double charges</td>
                <td className="highlight-col">Automatic in seconds</td>
                <td>Partial</td>
                <td>Hours of sorting</td>
              </tr>
              <tr>
                <td>Direct cancel links + .ics renewal alerts</td>
                <td className="highlight-col">Included</td>
                <td>Paywalled</td>
                <td>Manual</td>
              </tr>
              <tr>
                <td>Shareable 2026 Wrapped receipt PNG</td>
                <td className="highlight-col">4 styles + Privacy toggle</td>
                <td>No</td>
                <td>No</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
