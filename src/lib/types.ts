export type Category =
  | 'Streaming'
  | 'AI & Dev'
  | 'Music & Audio'
  | 'Cloud & Apps'
  | 'Health & Fitness'
  | 'Food & Delivery'
  | 'Shopping & News'
  | 'Gaming'
  | 'Finance & Bills'
  | 'Other';

export type Cadence = 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'annual';

export type CancelDifficulty = 'easy' | 'medium' | 'hard';

export type TriageStatus = 'undecided' | 'keep' | 'downgrade' | 'cancel';

export interface ServiceCatalogItem {
  id: string;
  name: string;
  aliases: string[];
  category: Category;
  typicalMonthly: number;
  annualPrice?: number;
  cancelUrl: string;
  difficulty: CancelDifficulty;
  cancelSteps: string;
  darkPatternTip?: string;
}

export interface RawTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number; // positive = money spent
  sourceFile: string;
  isRefund?: boolean;
}

export interface ColumnMapping {
  dateCol: string;
  descCol: string;
  amountCol?: string;
  debitCol?: string;
  creditCol?: string;
  invertSigns?: boolean;
}

export interface PendingCsvImport {
  fileName: string;
  headers: string[];
  sampleRows: Record<string, string>[];
  allRows: Record<string, string>[];
  suggested: ColumnMapping;
}

export interface SubscriptionItem {
  id: string;
  name: string;
  canonicalId?: string;
  category: Category;
  amount: number; // charge per billing cycle
  previousAmount?: number; // detected earlier price (for price hike alert)
  cadence: Cadence;
  monthlyEquiv: number;
  annualEquiv: number;
  confidence: 'high' | 'medium';
  source: 'csv' | 'quickpick' | 'manual';
  triage: TriageStatus;
  downgradeMonthly?: number; // target cheaper monthly price if downgraded
  lastCharged?: string; // YYYY-MM-DD
  nextRenewal?: string; // YYYY-MM-DD
  chargeCount: number;
  chargeDates: string[];
  chargeAmounts: number[];
  rawDescriptions: string[];
  cancelUrl?: string;
  difficulty?: CancelDifficulty;
  cancelSteps?: string;
  darkPatternTip?: string;
  isLikelyDiscretionary?: boolean;
  sourceFiles?: string[];
  notes?: string;
}

export type AlertType = 'price-hike' | 'duplicate' | 'annual-shock' | 'overlap' | 'zombie-high';

export interface LeakAlert {
  id: string;
  type: AlertType;
  severity: 'high' | 'medium';
  title: string;
  detail: string;
  impactYearly: number;
  subId?: string;
  category?: Category;
}

export interface AuditSummary {
  totalSubs: number;
  activeMonthly: number;
  activeAnnual: number;
  projected2027Monthly: number;
  projected2027Annual: number;
  savedMonthly: number;
  savedAnnual: number;
  fiveYearOpportunity: number; // invested at 7% APY compounded monthly
  fiveYearSaved: number;
  cutCount: number;
  downgradeCount: number;
  keepCount: number;
  undecidedCount: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  gradeLabel: string;
  personaTitle: string;
  personaSubtitle: string;
  categoryTotals: { category: Category; monthly: number; annual: number; count: number; pct: number }[];
  alerts: LeakAlert[];
  totalTransactionsScanned: number;
  dateRange?: { start: string; end: string };
}

export type CardTemplate = 'receipt' | 'poster' | 'reset' | 'landscape';
export type CardTheme = 'paper' | 'obsidian' | 'risograph';
export type AppView = 'landing' | 'audit' | 'wrapped' | 'kit';
