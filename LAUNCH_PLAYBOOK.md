# SubWrapped — Launch & Growth Playbook (Dec 25 → Jan 2027)

Timing window: **Dec 26 – Jan 15** is the single highest-intent personal finance window of the year ("New Year Money Reset", "No-Buy 2027", post-Spotify-Wrapped nostalgia).

---

## 1. Two-Minute Step To Turn On Real Revenue ($0/mo Cost)

A subscription killer should **never** charge a monthly subscription. Sell the **$9 One-Time "2027 Reset Pack"** (or `$5` Founding Week).

1. Create a free **$0/mo** account on one of these (skip Lemon Squeezy — it stopped accepting new sellers on Nov 16, 2026 and winds down March 31, 2027):
   - **Recommended:** [Polar.sh](https://polar.sh) (Merchant of Record, handles global sales tax, 5% + $0.50 per sale, open-source indie-favorite)
   - **Alternative 1:** [Stripe Payment Links](https://stripe.com/payments/payment-links) (2.9% + $0.30, fastest if you already have Stripe from Bubble Wrapped!)
   - **Alternative 2:** [Gumroad](https://gumroad.com) (10% flat, built-in Discover marketplace)
2. Create one **$9 one-time** product: `SubWrapped 2027 Reset Pack`.
3. In Vercel → `subwrapped` → **Settings → Environment Variables**, add:
   - `VITE_CHECKOUT_URL` = your checkout link
4. Trigger a redeploy. The banner in the **2027 Kit** tab automatically flips from Founding Preview (`$0`) to your live `$9 one-time` checkout button.

---

## 2. Copy-Paste Launch Posts (Zero Ad Spend)

### A. Hacker News — `Show HN` (Post Tue/Wed 8–10 AM PT)
- **Title:** `Show HN: SubWrapped – 100% local subscription audit & Wrapped receipt (no Plaid)`
- **Body:**
  > I built SubWrapped because every subscription tracker either forces a Plaid bank login, charges $6–$12/mo, or takes a 30–60% cut to cancel things for you.
  >
  > Everything runs strictly inside your browser (zero backend, zero database, zero uploads — source is open so you can verify). Drop one or more CSV statements from Chase/Amex/CapOne/BoA/Apple Card/etc. (or use the 60-second Quick-Pick list if you don't want to export), and it:
  > - Isolates recurring charges from coffee/grocery noise
  > - Flags price hikes, duplicate charges within 5 days, annual lump-sum shocks, and overlapping AI/streaming plans
  > - Gives direct cancel links, dark-pattern notes, and email scripts
  > - Exports an RFC 5545 `.ics` calendar file alerting you 3 days before every renewal
  > - Generates a shareable Wrapped PNG receipt (with a toggle to hide exact dollar amounts)
  >
  > There's a 1-click 2026 sample statement on the landing page so you can try the whole flow immediately. Would love feedback on bank CSV edge cases!
  > https://subwrapped.vercel.app

### B. Reddit — `r/SideProject` & `r/InternetIsBeautiful`
- **Title:** `I got tired of subscription trackers wanting my bank password and charging a subscription, so I built a 100% local CSV subscription autopsy + Wrapped receipt generator`
- **First comment:** Mention the privacy toggle for sharing receipts, the `.ics` renewal calendar guard (zero server), and ask which bank CSV format to improve next.

### C. Reddit — `r/frugal` / `r/personalfinance` / `r/nobuy` (Value-first, no hard sell!)
- **Title:** `Before Jan 1: How I ran a 10-minute 2026 subscription reset without linking my bank to Rocket Money (free tool + checklist)`
- **Hook:** Share the exact 3 leaks most people miss (silent mid-year price hikes like Netflix/Spotify, intro rates expiring like NYTimes, and annual Q1 renewals). Link SubWrapped as an optional browser-only shortcut.

### D. X / Twitter Thread
1. *Tweet 1:* Everyone posted Spotify Wrapped. Almost nobody checked their **Subscription Wrapped**. I built a 100% private, zero-bank-login tool that scans your bank CSV in-browser and prints your 2026 leak receipt. Drop a CSV or try the sample: https://subwrapped.vercel.app
2. *Tweet 2:* What it caught on a sample 12-month statement: 2 silent price hikes, 1 ChatGPT double charge, 1 forgotten $180/yr annual renewal, and 3 overlapping streaming plans. Total 5-year opportunity cost @ 7%: **$18,240**.
3. *Tweet 3:* It even has a **Privacy Mode toggle** that swaps exact dollars for percentages & grades so you can post your receipt safely — plus a one-click `.ics` calendar file that alerts you 3 days before every renewal. Zero servers, zero uploads, open-source code.

### E. Faceless 15-Second TikTok / Reels / YouTube Shorts Script
- **0–2s (Hook text on screen):** *"Before 2027 starts, do this 60-second check."*
- **2–6s (Screen record):** Drop a CSV (or click *Try live 2026 sample statement*) on `subwrapped.vercel.app`.
- **6–10s (Zoom on red alert cards):** *"It flags silent price hikes, double charges, and annual traps without your bank login."*
- **10–13s (Click Cut on Adobe + MasterClass, watch green 2027 Saved counter jump):** *"Then exports a calendar alert 3 days before every renewal."*
- **13–15s (Show Thermal Receipt PNG in Wrapped Studio):** *"Comment 'RESET' or grab the link in bio."*

---

## 3. Bonus: Quick Wins On Your Existing Apps

While researching your portfolio, I noticed **two huge easy wins** on apps you already built:

1. **Bubble Wrapped (`bubblewrapped.vercel.app`) — ALREADY has `$4.99` Stripe checkout!**
   - **Critical access check:** Your Vercel project had `ssoProtection: all_except_custom_domains` enabled — verify in an incognito window that public visitors aren't blocked by a Vercel login wall! (I disabled SSO protection on `subwrapped` automatically.)
   - **3 tiny polish fixes:**
     - Fix landing preview mismatch (`7,129 messages` on landing card vs `7,655` inside live `/story`).
     - Expose the dot-matrix hero numbers as accessible screen-reader/DOM text so search engines and screen readers see the stats.
     - Promote it **today–Dec 31** in group-chat communities, TikTok, and X ("Spotify Wrapped for your friend group chat — $4.99 one-time, zero uploads").
2. **Keel (`keel-budget-eta.vercel.app`)**
   - Add a **1-click sample dataset** so first-time visitors immediately see populated cash-flow & wealth charts instead of empty states.
   - Add multi-state / filing-status defaults (currently pre-filled for CA single filers).
   - Cross-link **SubWrapped → Keel**: *"Found $1,140/yr in canceled subs? Put it straight into your 2027 savings plan on Keel."* That gives you a real two-product personal finance funnel!
