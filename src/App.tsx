import { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Lock,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AppView,
  ColumnMapping,
  LeakAlert,
  PendingCsvImport,
  RawTransaction,
  SubscriptionItem,
} from './lib/types';
import { APP_CONFIG } from './lib/config';
import {
  applyColumnMapping,
  parseCsvFile,
  parseCsvText,
} from './lib/csvParser';
import {
  buildAuditSummary,
  cadenceMultiplierToMonthly,
  detectSubscriptionsFromTransactions,
} from './lib/auditEngine';
import { buildSampleStatement } from './data/sampleStatement';
import { LandingView } from './components/LandingView';
import { AuditDashboard } from './components/AuditDashboard';
import { WrappedStudio } from './components/WrappedStudio';
import { ResetKitView } from './components/ResetKitView';
import { QuickPickModal } from './components/QuickPickModal';
import { ColumnMapperModal } from './components/ColumnMapperModal';
import { AddSubscriptionModal } from './components/AddSubscriptionModal';

interface StoredState {
  subs: SubscriptionItem[];
  maybeRecurring: SubscriptionItem[];
  duplicates: LeakAlert[];
  totalTransactionsScanned: number;
  dateRange?: { start: string; end: string };
}

function loadStored(): StoredState | null {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredState;
    if (!Array.isArray(parsed.subs) || parsed.subs.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function App() {
  const saved = useMemo(() => loadStored(), []);
  const [view, setView] = useState<AppView>('landing');
  const [subs, setSubs] = useState<SubscriptionItem[]>(saved?.subs || []);
  const [maybeRecurring, setMaybeRecurring] = useState<SubscriptionItem[]>(saved?.maybeRecurring || []);
  const [duplicates, setDuplicates] = useState<LeakAlert[]>(saved?.duplicates || []);
  const [totalTxns, setTotalTxns] = useState<number>(saved?.totalTransactionsScanned || 0);
  const [dateRange, setDateRange] = useState<{ start: string; end: string } | undefined>(saved?.dateRange);

  const [showQuickPick, setShowQuickPick] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [pendingCsv, setPendingCsv] = useState<PendingCsvImport | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist locally on device
  useEffect(() => {
    try {
      if (subs.length === 0 && maybeRecurring.length === 0) {
        return;
      }
      const payload: StoredState = {
        subs,
        maybeRecurring,
        duplicates,
        totalTransactionsScanned: totalTxns,
        dateRange,
      };
      localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [subs, maybeRecurring, duplicates, totalTxns, dateRange]);

  const summary = useMemo(
    () => buildAuditSummary(subs, duplicates, totalTxns, dateRange),
    [subs, duplicates, totalTxns, dateRange]
  );

  const existingIds = useMemo(() => new Set(subs.map((s) => s.id)), [subs]);

  const mergeTransactions = (newTxns: RawTransaction[], appendMode: boolean) => {
    const result = detectSubscriptionsFromTransactions(newTxns);
    if (!appendMode) {
      setSubs(result.confirmed);
      setMaybeRecurring(result.maybeRecurring);
      setDuplicates(result.duplicates);
      setTotalTxns(newTxns.length);
      setDateRange(result.dateRange);
    } else {
      setSubs((prev) => {
        const byId = new Map(prev.map((s) => [s.id, s]));
        for (const incoming of result.confirmed) {
          if (!byId.has(incoming.id)) {
            byId.set(incoming.id, incoming);
          }
        }
        return Array.from(byId.values()).sort((a, b) => b.annualEquiv - a.annualEquiv);
      });
      setMaybeRecurring((prev) => {
        const byId = new Map(prev.map((s) => [s.id, s]));
        for (const incoming of result.maybeRecurring) {
          if (!byId.has(incoming.id)) byId.set(incoming.id, incoming);
        }
        return Array.from(byId.values());
      });
      setDuplicates((prev) => {
        const seen = new Set(prev.map((d) => d.id));
        return [...prev, ...result.duplicates.filter((d) => !seen.has(d.id))];
      });
      setTotalTxns((prev) => prev + newTxns.length);
    }

    if (result.confirmed.length === 0) {
      notify('No clear recurring subscriptions found — try Quick-Pick or Add Manual.');
    } else {
      notify(`Scanned ${newTxns.length} transactions · found ${result.confirmed.length} recurring plans!`);
    }
    setView('audit');
  };

  const handleFilesSelected = async (files: FileList, appendMode = false) => {
    const collected: RawTransaction[] = [];
    for (const file of Array.from(files)) {
      const res = await parseCsvFile(file);
      if (res.error) {
        notify(res.error);
      } else if (res.pending) {
        setPendingCsv(res.pending);
        return;
      } else if (res.transactions) {
        collected.push(...res.transactions);
      }
    }
    if (collected.length > 0) {
      mergeTransactions(collected, appendMode);
    }
  };

  const handlePasteSubmit = (text: string) => {
    const res = parseCsvText(text, 'pasted-statement');
    if (res.error) {
      notify(res.error);
    } else if (res.pending) {
      setPendingCsv(res.pending);
    } else if (res.transactions) {
      mergeTransactions(res.transactions, subs.length > 0);
    }
  };

  const handleColumnConfirm = (mapping: ColumnMapping) => {
    if (!pendingCsv) return;
    const txns = applyColumnMapping(pendingCsv.allRows, mapping, pendingCsv.fileName);
    setPendingCsv(null);
    if (txns.length === 0) {
      notify('No valid spending rows matched that mapping. Double-check the sign setting.');
      return;
    }
    mergeTransactions(txns, subs.length > 0);
  };

  const handleLoadSample = () => {
    const sample = buildSampleStatement();
    const res = detectSubscriptionsFromTransactions(sample);
    // Pre-mark 2 obvious cuts so the live savings & Wrapped card immediately shine
    const seeded = res.confirmed.map((s) =>
      s.canonicalId === 'adobe-cc' || s.canonicalId === 'masterclass' || s.canonicalId === 'nyt'
        ? { ...s, triage: 'cancel' as const }
        : s
    );
    setSubs(seeded);
    setMaybeRecurring(res.maybeRecurring);
    setDuplicates(res.duplicates);
    setTotalTxns(sample.length);
    setDateRange(res.dateRange);
    setView('audit');
    notify('Loaded 2026 sample statement — try clicking Keep / Trim / Cut!');
  };

  const handleQuickPickConfirm = (picked: SubscriptionItem[]) => {
    setSubs((prev) => {
      const byId = new Map(prev.map((s) => [s.id, s]));
      for (const p of picked) {
        if (!byId.has(p.id)) byId.set(p.id, p);
      }
      return Array.from(byId.values()).sort((a, b) => b.annualEquiv - a.annualEquiv);
    });
    setShowQuickPick(false);
    setView('audit');
    notify(`Added ${picked.length} subscription${picked.length === 1 ? '' : 's'}!`);
  };

  const handleUpdateSub = (id: string, patch: Partial<SubscriptionItem>) => {
    setSubs((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const next = { ...s, ...patch };
        const monthly = Number((next.amount * cadenceMultiplierToMonthly(next.cadence)).toFixed(2));
        return {
          ...next,
          monthlyEquiv: monthly,
          annualEquiv: Number((monthly * 12).toFixed(2)),
        };
      })
    );
  };

  const handleDeleteSub = (id: string) => {
    setSubs((prev) => prev.filter((s) => s.id !== id));
    notify('Removed from audit.');
  };

  const handlePromoteMaybe = (id: string) => {
    const item = maybeRecurring.find((m) => m.id === id);
    if (!item) return;
    setMaybeRecurring((prev) => prev.filter((m) => m.id !== id));
    setSubs((prev) => [...prev, { ...item, isLikelyDiscretionary: false }].sort((a, b) => b.annualEquiv - a.annualEquiv));
    notify(`Moved ${item.name} into your active audit.`);
  };

  const handleAddManual = (item: SubscriptionItem) => {
    setSubs((prev) => [item, ...prev].sort((a, b) => b.annualEquiv - a.annualEquiv));
    setShowAddModal(false);
    setView('audit');
    notify(`Added ${item.name}`);
  };

  const handleWipeData = () => {
    localStorage.removeItem(APP_CONFIG.storageKey);
    setSubs([]);
    setMaybeRecurring([]);
    setDuplicates([]);
    setTotalTxns(0);
    setDateRange(undefined);
    setView('landing');
    notify('All local data wiped from this browser.');
  };

  const hasData = subs.length > 0;

  return (
    <div className="app-shell">
      <header className="top-nav">
        <button
          type="button"
          className="brand-btn"
          onClick={() => setView('landing')}
          aria-label="SubWrapped home"
        >
          <span className="brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M5 3h14v18l-2.3-1.8L14.3 21 12 19.2 9.7 21l-2.4-1.8L5 21V3z"
                fill="#FDFCF9"
              />
              <rect x="8" y="8" width="8" height="2" rx="1" fill="#141412" />
              <rect x="8" y="12.5" width="8" height="2.4" rx="1" fill="#D13D23" />
            </svg>
          </span>
          <span>SubWrapped</span>
        </button>

        {hasData && (
          <nav className="nav-tabs" aria-label="Primary workspace navigation">
            <button
              id="tab-audit"
              type="button"
              className={`nav-tab ${view === 'audit' ? 'active' : ''}`}
              onClick={() => setView('audit')}
            >
              <FileText size={14} />
              <span className="tab-label">Audit</span>
              {summary.alerts.length > 0 && (
                <span className="nav-tab-badge">{summary.alerts.length}</span>
              )}
            </button>
            <button
              id="tab-wrapped"
              type="button"
              className={`nav-tab ${view === 'wrapped' ? 'active' : ''}`}
              onClick={() => setView('wrapped')}
            >
              <ImageIcon size={14} />
              <span className="tab-label">Wrapped</span>
            </button>
            <button
              id="tab-kit"
              type="button"
              className={`nav-tab ${view === 'kit' ? 'active' : ''}`}
              onClick={() => setView('kit')}
            >
              <Sparkles size={14} />
              <span className="tab-label">2027 Kit</span>
            </button>
          </nav>
        )}

        <div className="nav-right">
          <span className="privacy-tag">
            <Lock size={12} />
            100% On-Device
          </span>
        </div>
      </header>

      <main className="main-content">
        {view === 'landing' && (
          <LandingView
            onFilesSelected={(files) => handleFilesSelected(files, false)}
            onPasteSubmit={handlePasteSubmit}
            onOpenQuickPick={() => setShowQuickPick(true)}
            onLoadSample={handleLoadSample}
            hasExistingAudit={hasData}
            onResumeAudit={() => setView('audit')}
          />
        )}

        {view === 'audit' && (
          <AuditDashboard
            subs={subs}
            maybeRecurring={maybeRecurring}
            summary={summary}
            onUpdateSub={handleUpdateSub}
            onDeleteSub={handleDeleteSub}
            onPromoteMaybe={handlePromoteMaybe}
            onOpenAdd={() => setShowAddModal(true)}
            onOpenQuickPick={() => setShowQuickPick(true)}
            onMergeCsv={(files) => handleFilesSelected(files, true)}
            onGoToWrapped={() => setView('wrapped')}
            onNotify={notify}
          />
        )}

        {view === 'wrapped' && (
          <WrappedStudio summary={summary} subs={subs} onNotify={notify} />
        )}

        {view === 'kit' && (
          <ResetKitView summary={summary} subs={subs} onNotify={notify} />
        )}
      </main>

      <footer className="footer">
        <div>
          <strong>SubWrapped</strong> — zero servers, zero Plaid logins, zero data leaves your browser.
        </div>
        <div className="footer-links">
          <a href={APP_CONFIG.repoUrl} target="_blank" rel="noreferrer" className="text-link-btn">
            Open Source on GitHub
          </a>
          {hasData && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--accent-leak)' }}
              onClick={handleWipeData}
            >
              <Trash2 size={13} />
              Wipe Local Data
            </button>
          )}
        </div>
      </footer>

      {showQuickPick && (
        <QuickPickModal
          existingIds={existingIds}
          onClose={() => setShowQuickPick(false)}
          onConfirm={handleQuickPickConfirm}
        />
      )}

      {showAddModal && (
        <AddSubscriptionModal
          onClose={() => setShowAddModal(false)}
          onAdd={handleAddManual}
        />
      )}

      {pendingCsv && (
        <ColumnMapperModal
          pending={pendingCsv}
          onCancel={() => setPendingCsv(null)}
          onConfirm={handleColumnConfirm}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
