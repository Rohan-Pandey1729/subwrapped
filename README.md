# SubWrapped

**Your 2026 subscription autopsy & 2027 money reset. 100% private. Zero bank login.**

Live app: https://subwrapped.vercel.app

SubWrapped parses your bank or credit card CSV statements entirely in browser memory (zero uploads, zero servers, zero Plaid connections) and turns recurring charges, sneaky price hikes, double charges, and category overlaps into:

- An interactive **Keep / Trim / Cut** triage workspace with live 2027 savings & 5-year opportunity cost (at 7% APY)
- A **Cancel Playbook** with direct cancellation URLs, dark-pattern warnings, and copy-paste cancellation/refund email scripts
- A **Wrapped Share Studio** rendering 4 high-resolution PNG card formats (*Thermal Receipt*, *9:16 Story Poster*, *2027 Before/After Reset*, *16:9 Social Card*) in 3 themes with a **Privacy Mode toggle** to hide exact dollar amounts
- A **2027 Reset Kit** with RFC 5545 `.ics` Calendar Renewal Guard export (alerts 3 days before every renewal), CSV export, and a printable **2027 Subscription Pact**

## Privacy Guarantee

- **Zero backend, zero database, zero uploads.** Every CSV is parsed locally with PapaParse in browser memory.
- **No account or bank login.** Works with Chase, Amex, Capital One, Bank of America, Citi, Wells Fargo, Apple Card, Discover, Mercury, Revolut, Monzo, Venmo, PayPal, and any CSV via the manual column mapper.
- **Optional local persistence.** Audit state lives strictly in `localStorage` and can be wiped in one click from the footer.

## Monetization Setup (Takes 2 Minutes)

A subscription killer shouldn't charge a monthly subscription. SubWrapped is structured for a **$9 one-time "2027 Reset Pack"** (or pay-what-you-want).

1. Create a free **$0/mo** account on [Polar.sh](https://polar.sh), [Stripe Payment Links](https://stripe.com/payments/payment-links), or [Gumroad](https://gumroad.com). *(Note: Lemon Squeezy stopped accepting new sellers on Nov 16, 2026.)*
2. Create a single **$9 one-time** product called `SubWrapped 2027 Reset Pack`.
3. Set the Vercel environment variable `VITE_CHECKOUT_URL` to your checkout URL and redeploy.

Until `VITE_CHECKOUT_URL` is configured, SubWrapped runs in **Founding Launch** mode with every export unlocked so early users get maximum value and share freely.

## Local Development

```bash
npm install
npm run dev
npm run build
```

## Launch & Growth

See [`LAUNCH_PLAYBOOK.md`](./LAUNCH_PLAYBOOK.md) for copy-paste Reddit, Hacker News, X, TikTok/Reels, and Product Hunt launch posts timed for the Dec 25 → Jan 2027 New Year Money Reset wave.
