export const APP_CONFIG = {
  name: 'SubWrapped',
  tagline: 'Your 2026 subscription autopsy & 2027 money reset.',
  url: 'https://subwrapped.vercel.app',
  shortHost: 'subwrapped.vercel.app',
  repoUrl: 'https://github.com/Rohan-Pandey1729/subwrapped',
  year: 2026,
  nextYear: 2027,
  proPriceUsd: 9,
  /**
   * Drop your Polar.sh, Stripe Payment Link, or Gumroad checkout URL into
   * VITE_CHECKOUT_URL (Vercel env var) to accept real payments immediately.
   * Keep empty during Founding Launch to offer free access + optional tip.
   */
  proCheckoutUrl: (import.meta.env.VITE_CHECKOUT_URL as string | undefined) || '',
  tipUrl: (import.meta.env.VITE_TIP_URL as string | undefined) || '',
  storageKey: 'subwrapped_state_v1',
  proUnlockKey: 'subwrapped_pro_v1',
  /** Optional local founding-launch unlock code when checkout URL is added later */
  foundingPromoCode: 'FOUNDING2027',
};
