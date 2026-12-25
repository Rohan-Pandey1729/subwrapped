import type { AuditSummary, CardTemplate, CardTheme, SubscriptionItem } from './types';
import { cadenceLabel, fmtUsd, fmtUsdWhole } from './auditEngine';
import { APP_CONFIG } from './config';

interface ThemePalette {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  save: string;
  rule: string;
}

const THEMES: Record<CardTheme, ThemePalette> = {
  paper: {
    bg: '#F6F2E9',
    surface: '#FDFCF9',
    ink: '#141412',
    muted: '#6E685D',
    accent: '#D13D23',
    save: '#1B6B4A',
    rule: 'rgba(20,20,18,0.18)',
  },
  obsidian: {
    bg: '#121210',
    surface: '#1C1B18',
    ink: '#F5F0E6',
    muted: '#9D9689',
    accent: '#F05D43',
    save: '#46C08A',
    rule: 'rgba(245,240,230,0.18)',
  },
  risograph: {
    bg: '#D13D23',
    surface: '#FDFCF9',
    ink: '#141412',
    muted: '#5D574E',
    accent: '#D13D23',
    save: '#1B6B4A',
    rule: 'rgba(20,20,18,0.2)',
  },
};

function drawDashedLine(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string
) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawZigzagPaper(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  const teeth = 22;
  const toothW = w / teeth;
  const toothH = 14;

  ctx.save();
  ctx.shadowColor = 'rgba(20,20,18,0.18)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + toothH);
  for (let i = 0; i < teeth; i++) {
    ctx.lineTo(x + toothW * (i + 0.5), y);
    ctx.lineTo(x + toothW * (i + 1), y + toothH);
  }
  ctx.lineTo(x + w, y + h - toothH);
  for (let i = teeth; i > 0; i--) {
    ctx.lineTo(x + toothW * (i - 0.5), y + h);
    ctx.lineTo(x + toothW * (i - 1), y + h - toothH);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBarcode(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  let cx = x;
  let seed = 42;
  while (cx < x + w - 4) {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    const barW = 2 + (seed % 5);
    const gap = 3 + ((seed >> 4) % 5);
    if (cx + barW <= x + w) {
      ctx.fillRect(cx, y, barW, h);
    }
    cx += barW + gap;
  }
  ctx.restore();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxWidth) {
    s = s.slice(0, -1);
  }
  return s + '…';
}

export function renderShareCard(
  canvas: HTMLCanvasElement,
  template: CardTemplate,
  theme: CardTheme,
  summary: AuditSummary,
  subs: SubscriptionItem[],
  hideAmounts: boolean
) {
  const pal = THEMES[theme];
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const sortedSubs = [...subs].sort((a, b) => b.annualEquiv - a.annualEquiv);
  const topSubs = sortedSubs.slice(0, 8);

  if (template === 'receipt') {
    const W = 900;
    const H = 1480;
    canvas.width = W;
    canvas.height = H;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    const rx = 100;
    const ry = 80;
    const rw = W - 200;
    const rh = H - 160;
    drawZigzagPaper(ctx, rx, ry, rw, rh, pal.surface);

    const pad = 64;
    const left = rx + pad;
    const right = rx + rw - pad;
    const center = W / 2;

    // Header
    ctx.fillStyle = pal.ink;
    ctx.textAlign = 'center';
    ctx.font = '700 34px "JetBrains Mono", monospace';
    ctx.fillText('SUBWRAPPED 2026', center, ry + 96);
    ctx.fillStyle = pal.muted;
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.fillText('SUBSCRIPTION AUTOPSY RECEIPT', center, ry + 132);
    ctx.fillText(`DEC 25, 2026 · ${summary.totalSubs} ACTIVE PLANS`, center, ry + 164);

    // Stamp badge
    ctx.save();
    ctx.translate(center, ry + 224);
    ctx.rotate(-0.05);
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(-116, -24, 232, 48);
    ctx.fillStyle = pal.accent;
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText(`GRADE ${summary.grade}`, 0, 9);
    ctx.restore();

    drawDashedLine(ctx, left, right, ry + 286, pal.rule);

    // Line items
    let y = ry + 340;
    ctx.textAlign = 'left';
    for (const s of topSubs) {
      const label = truncateText(ctx, `${s.triage === 'cancel' ? '✕ ' : ''}${s.name.toUpperCase()}`, 370);
      ctx.fillStyle = s.triage === 'cancel' ? pal.muted : pal.ink;
      ctx.font = '600 22px "JetBrains Mono", monospace';
      ctx.fillText(label, left, y);

      ctx.textAlign = 'right';
      const val = hideAmounts
        ? `${Math.round((s.annualEquiv / Math.max(summary.activeAnnual, 1)) * 100)}% share`
        : `${fmtUsd(s.amount)}${cadenceLabel(s.cadence)}`;
      ctx.fillStyle = s.previousAmount ? pal.accent : pal.ink;
      ctx.fillText(val, right, y);

      ctx.textAlign = 'left';
      y += 28;
      ctx.font = '500 16px "JetBrains Mono", monospace';
      ctx.fillStyle = s.previousAmount ? pal.accent : pal.muted;
      const note =
        s.triage === 'cancel'
          ? 'MARKED FOR 2027 CUT'
          : s.previousAmount
          ? `↑ PRICE HIKE DETECTED`
          : s.category.toUpperCase();
      ctx.fillText(note, left, y);
      y += 42;
    }

    if (sortedSubs.length > 8) {
      ctx.fillStyle = pal.muted;
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillText(`+ ${sortedSubs.length - 8} more recurring charges`, left, y + 6);
      y += 40;
    }

    const totalY = Math.max(y + 20, ry + 930);
    drawDashedLine(ctx, left, right, totalY, pal.rule);

    // Totals
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'left';
    ctx.fillText('LEAK PERSONA', left, totalY + 50);
    ctx.textAlign = 'right';
    ctx.fillStyle = pal.ink;
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(truncateText(ctx, summary.personaTitle.toUpperCase(), 320), right, totalY + 50);

    ctx.textAlign = 'left';
    ctx.fillStyle = pal.muted;
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText('TOTAL ANNUAL BURN', left, totalY + 106);
    ctx.textAlign = 'right';
    ctx.fillStyle = pal.accent;
    ctx.font = '700 38px "JetBrains Mono", monospace';
    ctx.fillText(hideAmounts ? `${summary.totalSubs} SUBS` : `${fmtUsdWhole(summary.activeAnnual)}/yr`, right, totalY + 110);

    ctx.textAlign = 'left';
    ctx.fillStyle = pal.muted;
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText(hideAmounts ? '2027 CUTS PLANNED' : '2027 SAVINGS PLAN', left, totalY + 162);
    ctx.textAlign = 'right';
    ctx.fillStyle = pal.save;
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText(
      hideAmounts
        ? `${summary.cutCount} / ${summary.totalSubs} cut`
        : `${fmtUsdWhole(summary.savedAnnual)} saved`,
      right,
      totalY + 164
    );

    drawDashedLine(ctx, left, right, totalY + 206, pal.rule);
    drawBarcode(ctx, center - 190, totalY + 236, 380, 68, pal.ink);

    ctx.textAlign = 'center';
    ctx.fillStyle = pal.muted;
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText('100% LOCAL · ZERO BANK LOGIN', center, totalY + 340);
    ctx.fillStyle = pal.ink;
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(APP_CONFIG.shortHost, center, totalY + 372);
    return;
  }

  if (template === 'poster') {
    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    const cardInk = theme === 'risograph' ? '#FDFCF9' : pal.ink;
    const cardMuted = theme === 'risograph' ? 'rgba(253,252,249,0.78)' : pal.muted;
    const cardAccent = theme === 'risograph' ? '#141412' : pal.accent;

    ctx.textAlign = 'left';
    ctx.fillStyle = cardMuted;
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText('SUBWRAPPED · 2026 EDITION', 86, 130);

    // Big serif hero headline
    ctx.fillStyle = cardInk;
    ctx.font = '400 104px "Instrument Serif", Georgia, serif';
    ctx.fillText('My 2026', 86, 300);
    ctx.font = 'italic 104px "Instrument Serif", Georgia, serif';
    ctx.fillText('recurring leaks.', 86, 405);

    // Main stat box
    drawRoundedRect(ctx, 86, 485, W - 172, 340, 28, pal.surface);
    ctx.fillStyle = pal.muted;
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(hideAmounts ? 'LEAK GRADE' : 'ANNUAL SUBSCRIPTION BURN', 142, 560);

    ctx.fillStyle = pal.accent;
    ctx.font = '700 116px "JetBrains Mono", monospace';
    ctx.fillText(
      hideAmounts ? `${summary.grade}` : fmtUsdWhole(summary.activeAnnual),
      142,
      698
    );

    ctx.fillStyle = pal.ink;
    ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      hideAmounts
        ? `${summary.totalSubs} active subscriptions · ${summary.alerts.length} alerts`
        : `${fmtUsdWhole(summary.activeMonthly)}/mo · 5-yr opportunity cost ${fmtUsdWhole(summary.fiveYearOpportunity)}`,
      142,
      768
    );

    // Persona block
    ctx.fillStyle = cardMuted;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('MY AUTOPAY PERSONA', 86, 920);
    ctx.fillStyle = cardInk;
    ctx.font = '400 66px "Instrument Serif", Georgia, serif';
    ctx.fillText(truncateText(ctx, summary.personaTitle, 900), 86, 998);
    ctx.fillStyle = cardMuted;
    ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(truncateText(ctx, summary.personaSubtitle, 900), 86, 1048);

    // Category bars
    ctx.fillStyle = cardMuted;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('WHERE IT WENT', 86, 1160);

    let barY = 1218;
    const barW = W - 172;
    for (const c of summary.categoryTotals.slice(0, 4)) {
      ctx.fillStyle = cardInk;
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(c.category, 86, barY);
      ctx.textAlign = 'right';
      ctx.font = '600 26px "JetBrains Mono", monospace';
      ctx.fillText(hideAmounts ? `${c.pct}%` : `${fmtUsdWhole(c.annual)}/yr`, W - 86, barY);

      ctx.textAlign = 'left';
      drawRoundedRect(ctx, 86, barY + 18, barW, 20, 10, theme === 'risograph' ? 'rgba(253,252,249,0.28)' : pal.rule);
      drawRoundedRect(
        ctx,
        86,
        barY + 18,
        Math.max(24, (barW * Math.min(c.pct, 100)) / 100),
        20,
        10,
        c === summary.categoryTotals[0] ? cardAccent : cardInk
      );
      barY += 108;
    }

    // 2027 pledge footer
    drawRoundedRect(ctx, 86, 1656, W - 172, 134, 22, theme === 'obsidian' ? '#1E332A' : '#1B6B4A');
    ctx.fillStyle = '#FDFCF9';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('2027 RESET PLAN', 136, 1712);
    ctx.font = '700 38px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      hideAmounts
        ? `Cutting ${summary.cutCount} of ${summary.totalSubs} subscriptions`
        : `Saving ${fmtUsdWhole(summary.savedAnnual)}/yr (${summary.cutCount} cut)`,
      136,
      1760
    );

    ctx.textAlign = 'center';
    ctx.fillStyle = cardMuted;
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(`${APP_CONFIG.shortHost} · zero bank login`, W / 2, 1858);
    return;
  }

  if (template === 'reset') {
    const W = 1080;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);

    const headInk = theme === 'risograph' ? '#FDFCF9' : pal.ink;
    const headMuted = theme === 'risograph' ? 'rgba(253,252,249,0.78)' : pal.muted;

    ctx.fillStyle = headMuted;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('SUBWRAPPED · 2026 → 2027 RESET', 78, 96);

    ctx.fillStyle = headInk;
    ctx.font = '400 78px "Instrument Serif", Georgia, serif';
    ctx.fillText('My 2027 Subscription Cut', 78, 190);

    // Left panel: 2026
    const panelW = (W - 78 * 2 - 28) / 2;
    drawRoundedRect(ctx, 78, 250, panelW, 430, 24, pal.surface);
    ctx.fillStyle = pal.muted;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText('2026 BEFORE', 122, 326);
    ctx.fillStyle = pal.accent;
    ctx.font = '700 68px "JetBrains Mono", monospace';
    ctx.fillText(hideAmounts ? `${summary.totalSubs}` : fmtUsdWhole(summary.activeAnnual), 122, 430);
    ctx.fillStyle = pal.muted;
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(hideAmounts ? 'active subscriptions' : 'per year in recurring spend', 122, 478);
    ctx.fillStyle = pal.ink;
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText(`Grade: ${summary.grade}`, 122, 608);

    // Right panel: 2027
    const rightX = 78 + panelW + 28;
    drawRoundedRect(ctx, rightX, 250, panelW, 430, 24, pal.surface);
    ctx.fillStyle = pal.save;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText('2027 AFTER', rightX + 44, 326);
    ctx.fillStyle = pal.save;
    ctx.font = '700 68px "JetBrains Mono", monospace';
    ctx.fillText(
      hideAmounts ? `${Math.max(0, summary.totalSubs - summary.cutCount)}` : fmtUsdWhole(summary.projected2027Annual),
      rightX + 44,
      430
    );
    ctx.fillStyle = pal.muted;
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(hideAmounts ? 'kept subscriptions' : 'projected yearly spend', rightX + 44, 478);
    ctx.fillStyle = pal.save;
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText(`${summary.cutCount} cut · ${summary.downgradeCount} down`, rightX + 44, 608);

    // Bottom highlight bar
    drawRoundedRect(ctx, 78, 720, W - 156, 210, 24, theme === 'obsidian' ? '#1E332A' : '#141412');
    ctx.fillStyle = 'rgba(253,252,249,0.72)';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(hideAmounts ? 'YEARLY LEAK REDUCTION' : 'BACK IN MY POCKET IN 2027', 124, 790);
    ctx.fillStyle = '#FDFCF9';
    ctx.font = '700 84px "JetBrains Mono", monospace';
    const pctSaved = summary.activeAnnual > 0 ? Math.round((summary.savedAnnual / summary.activeAnnual) * 100) : 0;
    ctx.fillText(hideAmounts ? `${pctSaved}% cut` : `+${fmtUsdWhole(summary.savedAnnual)}/yr`, 124, 882);

    ctx.textAlign = 'center';
    ctx.fillStyle = headMuted;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(`Run yours free & private → ${APP_CONFIG.shortHost}`, W / 2, 1008);
    return;
  }

  // Landscape (1200x675 for X / LinkedIn / Reddit)
  const W = 1200;
  const H = 675;
  canvas.width = W;
  canvas.height = H;

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);

  const headInk = theme === 'risograph' ? '#FDFCF9' : pal.ink;
  const headMuted = theme === 'risograph' ? 'rgba(253,252,249,0.78)' : pal.muted;

  ctx.textAlign = 'left';
  ctx.fillStyle = headMuted;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('SUBWRAPPED 2026 · PRIVATE SUBSCRIPTION AUDIT', 68, 76);

  ctx.fillStyle = headInk;
  ctx.font = '400 72px "Instrument Serif", Georgia, serif';
  ctx.fillText(truncateText(ctx, summary.personaTitle, 640), 68, 178);

  ctx.fillStyle = headMuted;
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateText(ctx, summary.personaSubtitle, 665), 68, 226);

  // Metric pills
  drawRoundedRect(ctx, 68, 290, 320, 210, 20, pal.surface);
  ctx.fillStyle = pal.muted;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(hideAmounts ? 'LEAK GRADE' : '2026 ANNUAL BURN', 102, 344);
  ctx.fillStyle = pal.accent;
  ctx.font = '700 58px "JetBrains Mono", monospace';
  ctx.fillText(hideAmounts ? summary.grade : fmtUsdWhole(summary.activeAnnual), 102, 424);
  ctx.fillStyle = pal.muted;
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${summary.totalSubs} recurring charges`, 102, 464);

  drawRoundedRect(ctx, 412, 290, 320, 210, 20, pal.surface);
  ctx.fillStyle = pal.save;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(hideAmounts ? '2027 CUTS' : '2027 SAVINGS', 446, 344);
  ctx.fillStyle = pal.save;
  ctx.font = '700 58px "JetBrains Mono", monospace';
  ctx.fillText(
    hideAmounts ? `${summary.cutCount}/${summary.totalSubs}` : fmtUsdWhole(summary.savedAnnual),
    446,
    424
  );
  ctx.fillStyle = pal.muted;
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${summary.alerts.length} leak alerts caught`, 446, 464);

  // Right receipt stub
  drawZigzagPaper(ctx, 780, 68, 352, 540, pal.surface);
  ctx.textAlign = 'center';
  ctx.fillStyle = pal.ink;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('TOP LEAKS', 956, 130);
  drawDashedLine(ctx, 816, 1096, 152, pal.rule);

  let ry = 198;
  for (const s of sortedSubs.slice(0, 5)) {
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.ink;
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText(truncateText(ctx, s.name, 175), 816, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = pal.accent;
    ctx.fillText(
      hideAmounts ? `${Math.round((s.annualEquiv / Math.max(summary.activeAnnual, 1)) * 100)}%` : `${fmtUsdWhole(s.annualEquiv)}/yr`,
      1096,
      ry
    );
    ry += 52;
  }
  drawDashedLine(ctx, 816, 1096, 468, pal.rule);
  drawBarcode(ctx, 836, 496, 240, 48, pal.ink);
  ctx.textAlign = 'center';
  ctx.fillStyle = pal.muted;
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(APP_CONFIG.shortHost, 956, 574);

  ctx.textAlign = 'left';
  ctx.fillStyle = headMuted;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(`100% browser-only · zero bank login`, 68, 608);
}
