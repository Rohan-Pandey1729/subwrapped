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
  Cadence,
  ColumnMapping,
  LeakAlert,
  PendingCsvImport,
  RawTransaction,
  SubscriptionItem,
  TriageStatus,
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
import { downloadSampleCsv, safeExternalUrl } from './lib/exporters';
import { buildSampleStatement } from './data/sampleStatement';
import { LandingView } from './components/LandingView';
import { AuditDashboard } from './components/AuditDashboard';
import { WrappedStudio } from './components/WrappedStudio';
import { ResetKitView } from './components/ResetKitView';
import { QuickPickModal } from './components/QuickPickModal';
import { ColumnMapperModal } from './components/ColumnMapperModal';
import { AddSubscriptionModal } from './components/AddSubscriptionModal';
import { PrivacyModal } from './components/PrivacyModal';

interface StoredState {
  subs: SubscriptionItem[];
  maybeRecurring: SubscriptionItem[];
  duplicates: LeakAlert[];
  totalTransactionsScanned: number;
  dateRange?: { start: string; end: string };
  isSampleMode?: boolean;
}

const VALID_CADENCES = new Set<Cadence>(['weekly', 'biweekly', 'monthly', 'quarterly', 'annual']);
const VALID_TRIAGE = new Set<TriageStatus>(['undecided', 'keep', 'downgrade', 'cancel']);

function sanitizeSubItem(raw: unknown): SubscriptionItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' && r.id.length <= 200 ? r.id : null;
  const name = typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 140) : null;
  const amount = typeof r.amount === 'number' && Number.isFinite(r.amount) && r.amount >= 0 && r.amount <= 25000 ? r.amount : null;
  if (!id || !name || amount === null) return null;

  const cadence: Cadence = VALID_CADENCES.has(r.cadence as Cadence) ? (r.cadence as Cadence) : 'monthly';
  const triage: TriageStatus = VALID_TRIAGE.has(r.triage as TriageStatus) ? (r.triage as TriageStatus) : 'undecided';
  const monthly = Number((amount * cadenceMultiplierToMonthly(cadence)).toFixed(2));

  return {
    ...(r as unknown as SubscriptionItem),
    id,
    name,
    amount,
    cadence,
    triage,
    monthlyEquiv: monthly,
    annualEquiv: Number((monthly * 12).toFixed(2)),
    cancelUrl: safeExternalUrl(typeof r.cancelUrl === 'string' ? r.cancelUrl : undefined),
    chargeDates: Array.isArray(r.chargeDates) ? r.chargeDates.filter((d): d is string => typeof d === 'string').slice(0, 60) : [],
    chargeAmounts: Array.isArray(r.chargeAmounts) ? r.chargeAmounts.filter((n): n is number => typeof n === 'number' && Number.isFinite(n)).slice(0, 60) : [],
    rawDescriptions: Array.isArray(r.rawDescriptions) ? r.rawDescriptions.filter((s): s is string => typeof s === 'string').slice(0, 5) : [],
  };
}

function loadStored(): StoredState | null {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    if (!Array.isArray(parsed.subs) || parsed.subs.length === 0) return null;
    const subs = parsed.subs.map(sanitizeSubItem).filter((x): x is SubscriptionItem => x !== null);
    if (subs.length === 0) return null;
    const maybeRecurring = Array.isArray(parsed.maybeRecurring)
      ? parsed.maybeRecurring.map(sanitizeSubItem).filter((x): x is SubscriptionItem => x !== null)
      : [];
    const duplicates = Array.isArray(parsed.duplicates) ? parsed.duplicates.slice(0, 200) : [];
    const totalTransactionsScanned =
      typeof parsed.totalTransactionsScanned === 'number' && Number.isFinite(parsed.totalTransactionsScanned)
        ? Math.max(0, Math.min(200000, parsed.totalTransactionsScanned))
        : 0;

    return {
      subs,
      maybeRecurring,
      duplicates,
      totalTransactionsScanned,
      dateRange:
        parsed.dateRange && typeof parsed.dateRange.start === 'string' && typeof parsed.dateRange.end === 'string'
          ? parsed.dateRange
          : undefined,
      isSampleMode: Boolean(parsed.isSampleMode),
    };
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
  const [isSampleMode, setIsSampleMode] = useState<boolean>(Boolean(saved?.isSampleMode));

  const [showQuickPick, setShowQuickPick] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [pendingCsv, setPendingCsv] = useState<PendingCsvImport | null>(null);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const [proUnlocked, setProUnlocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem(APP_CONFIG.proUnlockKey) === 'true';
    } catch {
      return false;
    }
  });

  const notify = (msg: string, undo?: () => void) => {
    setToast({ msg, undo });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 5500 : 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Handle Polar / Stripe post-checkout redirect (?unlocked=1&checkout_id=...)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('unlocked') === '1') {
        localStorage.setItem(APP_CONFIG.proUnlockKey, 'true');
        setProUnlocked(true);
        setView(saved?.subs?.length ? 'kit' : 'landing');
        notify('Thank you! Your 2027 Reset Pack is unlocked on this device.');
        // Strip checkout query params so shared URLs stay clean
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {
      // ignore storage/history errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global Escape key closes any open modal for effortless keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showPrivacyModal) setShowPrivacyModal(false);
        else if (showQuickPick) setShowQuickPick(false);
        else if (showAddModal) setShowAddModal(false);
        else if (pendingCsv) setPendingCsv(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPrivacyModal, showQuickPick, showAddModal, pendingCsv]);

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
        isSampleMode,
      };
      localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [subs, maybeRecurring, duplicates, totalTxns, dateRange, isSampleMode]);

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
      setIsSampleMode(false);
    } else {
      setSubs((prev) => {
        const byId = new Map(prev.map((s) => [s.id, s]));
        for (const incoming of result.confirmed) {
          if (!byId.has(incoming.id)) byId.set(incoming.id, incoming);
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
      setIsSampleMode(false);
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
      mergeTransactions(res.transactions, subs.length > 0 && !isSampleMode);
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
    mergeTransactions(txns, subs.length > 0 && !isSampleMode);
  };

  const handleLoadSample = () => {
    const sample = buildSampleStatement();
    const res = detectSubscriptionsFromTransactions(sample);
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
    setIsSampleMode(true);
    setView('audit');
    notify('Loaded 2026 sample statement — try clicking Keep / Trim / Cut!');
  };

  const handleDownloadSampleCsv = () => {
    downloadSampleCsv(buildSampleStatement());
    notify('Downloaded sample-2026-statement.csv — drop it in anytime to test!');
  };

  const handleQuickPickConfirm = (picked: SubscriptionItem[]) => {
    setSubs((prev) => {
      const base = isSampleMode ? [] : prev;
      const byId = new Map(base.map((s) => [s.id, s]));
      for (const p of picked) {
        if (!byId.has(p.id)) byId.set(p.id, p);
      }
      return Array.from(byId.values()).sort((a, b) => b.annualEquiv - a.annualEquiv);
    });
    if (isSampleMode) {
      setMaybeRecurring([]);
      setDuplicates([]);
      setTotalTxns(0);
      setDateRange(undefined);
      setIsSampleMode(false);
    }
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

  const handleKeepRemaining = () => {
    setSubs((prev) => prev.map((s) => (s.triage === 'undecided' ? { ...s, triage: 'keep' } : s)));
    notify('Marked all remaining subscriptions as Keep!');
  };

  const handleDeleteSub = (id: string) => {
    const removed = subs.find((s) => s.id === id);
    if (!removed) return;
    setSubs((prev) => prev.filter((s) => s.id !== id));
    notify(`Removed ${removed.name}`, () => {
      setSubs((prev) => [...prev, removed].sort((a, b) => b.annualEquiv - a.annualEquiv));
      setToast({ msg: `Restored ${removed.name}` });
    });
  };

  const handlePromoteMaybe = (id: string) => {
    const item = maybeRecurring.find((m) => m.id === id);
    if (!item) return;
    setMaybeRecurring((prev) => prev.filter((m) => m.id !== id));
    setSubs((prev) => [...prev, { ...item, isLikelyDiscretionary: false }].sort((a, b) => b.annualEquiv - a.annualEquiv));
    notify(`Moved ${item.name} into your active audit.`);
  };

  const handleAddManual = (item: SubscriptionItem) => {
    setSubs((prev) => [item, ...(isSampleMode ? [] : prev)].sort((a, b) => b.annualEquiv - a.annualEquiv));
    if (isSampleMode) {
      setMaybeRecurring([]);
      setDuplicates([]);
      setTotalTxns(0);
      setDateRange(undefined);
      setIsSampleMode(false);
    }
    setShowAddModal(false);
    setView('audit');
    notify(`Added ${item.name}`);
  };

  const handleWipeData = () => {
    try {
      localStorage.removeItem(APP_CONFIG.storageKey);
    } catch {
      // ignore
    }
    setSubs([]);
    setMaybeRecurring([]);
    setDuplicates([]);
    setTotalTxns(0);
    setDateRange(undefined);
    setIsSampleMode(false);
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
          <button
            id="privacy-proof-btn"
            type="button"
            className="privacy-tag privacy-tag-btn"
            onClick={() => setShowPrivacyModal(true)}
            aria-label="Inspect privacy and security guarantees"
          >
            <Lock size={12} />
            100% On-Device
          </button>
        </div>
      </header>

      <main className="main-content">
        {view === 'landing' && (
          <LandingView
            onFilesSelected={(files) => handleFilesSelected(files, false)}
            onPasteSubmit={handlePasteSubmit}
            onOpenQuickPick={() => setShowQuickPick(true)}
            onLoadSample={handleLoadSample}
            onDownloadSampleCsv={handleDownloadSampleCsv}
            hasExistingAudit={hasData}
            onResumeAudit={() => setView('audit')}
          />
        )}

        {view === 'audit' && (
          <AuditDashboard
            subs={subs}
            maybeRecurring={maybeRecurring}
            summary={summary}
            isSampleMode={isSampleMode}
            onUpdateSub={handleUpdateSub}
            onKeepRemaining={handleKeepRemaining}
            onDeleteSub={handleDeleteSub}
            onPromoteMaybe={handlePromoteMaybe}
            onOpenAdd={() => setShowAddModal(true)}
            onOpenQuickPick={() => setShowQuickPick(true)}
            onMergeCsv={(files) => handleFilesSelected(files, !isSampleMode)}
            onReplaceWithCsv={(files) => handleFilesSelected(files, false)}
            onStartFresh={handleWipeData}
            onGoToWrapped={() => setView('wrapped')}
            onNotify={notify}
          />
        )}

        {view === 'wrapped' && (
          <WrappedStudio summary={summary} subs={subs} onNotify={notify} />
        )}

        {view === 'kit' && (
          <ResetKitView
            summary={summary}
            subs={subs}
            proUnlocked={proUnlocked}
            onNotify={notify}
          />
        )}
      </main>

      <footer className="footer">
        <div>
          <strong>SubWrapped</strong> — zero servers, zero Plaid logins, <code>connect-src 'none'</code> locked.
        </div>
        <div className="footer-links">
          <button
            type="button"
            className="text-link-btn"
            onClick={() => setShowPrivacyModal(true)}
          >
            Verify Privacy
          </button>
          <a href={APP_CONFIG.repoUrl} target="_blank" rel="noopener noreferrer" className="text-link-btn">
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
          existingIds={isSampleMode ? new Set() : existingIds}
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

      {showPrivacyModal && (
        <PrivacyModal
          hasData={hasData}
          onClose={() => setShowPrivacyModal(false)}
          onWipeData={handleWipeData}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast.msg}</span>
          {toast.undo && (
            <button type="button" className="toast-undo-btn" onClick={toast.undo}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
