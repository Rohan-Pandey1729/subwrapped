import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Download, HelpCircle } from 'lucide-react';

interface BankGuideProps {
  onDownloadSampleCsv: () => void;
}

const BANK_GUIDES: { id: string; name: string; steps: string[] }[] = [
  {
    id: 'chase',
    name: 'Chase',
    steps: [
      'Sign in on chase.com (desktop works best) and open your checking or card account.',
      'Click the download icon (↓) above your transaction list.',
      'Choose File Type: "CSV", pick the past 12 months, and click Download.',
    ],
  },
  {
    id: 'amex',
    name: 'Amex',
    steps: [
      'Log in on americanexpress.com and select your card.',
      'Click "Statements & Activity" → "Download" (top right).',
      'Select "CSV" and "Year to Date" (or Custom Dates), then click Download.',
    ],
  },
  {
    id: 'capone',
    name: 'Capital One',
    steps: [
      'Open your card or checking account on capitalone.com.',
      'Click "Download Transactions" above the activity table.',
      'Pick CSV format, select the past 12 months, and save.',
    ],
  },
  {
    id: 'boa',
    name: 'Bank of America',
    steps: [
      'Open your account on bankofamerica.com.',
      'Click "Download" above the transactions table.',
      'Choose "Microsoft Excel Format (.csv)" and pick your date range.',
    ],
  },
  {
    id: 'citi',
    name: 'Citi',
    steps: [
      'Sign in on citi.com and open your card account.',
      'Click "View All Activity" → "Download".',
      'Select "CSV (Spreadsheet)" and pick your billing periods.',
    ],
  },
  {
    id: 'apple',
    name: 'Apple Card',
    steps: [
      'On iPhone, open Wallet → Apple Card → Card Balance.',
      'Scroll down and tap a month → "Export Transactions".',
      'Choose CSV and AirDrop/email it to yourself, or tap Quick-Pick above instead!',
    ],
  },
  {
    id: 'wellsfargo',
    name: 'Wells Fargo',
    steps: [
      'Log in on wellsfargo.com and open your account.',
      'Click "Download Account Activity".',
      'Set Format to "Comma Delimited (.csv)" and click Download.',
    ],
  },
  {
    id: 'other',
    name: 'Venmo / Revolut / Other',
    steps: [
      'Go to Statements / Activity → Export CSV in your app or web portal.',
      'Don’t worry if column names look unusual — our column mapper handles any CSV.',
      'Or simply highlight & copy rows from the web page and click "Paste statement rows".',
    ],
  },
];

export const BankGuideDrawer: React.FC<BankGuideProps> = ({ onDownloadSampleCsv }) => {
  const [open, setOpen] = useState(false);
  const [activeBank, setActiveBank] = useState(BANK_GUIDES[0].id);

  const guide = BANK_GUIDES.find((b) => b.id === activeBank) || BANK_GUIDES[0];

  return (
    <div className="bank-guide-wrap">
      <button
        id="toggle-bank-guide-btn"
        type="button"
        className="bank-guide-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <HelpCircle size={15} />
          Not sure how to download a CSV from your bank? (30-second guide)
        </span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {open && (
        <div className="bank-guide-body">
          <div className="filter-group" style={{ marginBottom: 14 }}>
            {BANK_GUIDES.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`filter-chip ${activeBank === b.id ? 'active' : ''}`}
                onClick={() => setActiveBank(b.id)}
              >
                {b.name}
              </button>
            ))}
          </div>

          <ol className="bank-steps-list">
            {guide.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>

          <div className="bank-guide-foot">
            <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Tip: Download a fake test file first if you want to verify how uploads work.
            </span>
            <button
              type="button"
              className="text-link-btn"
              style={{ fontSize: '0.8rem' }}
              onClick={onDownloadSampleCsv}
            >
              <Download size={13} />
              Download sample .csv
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
