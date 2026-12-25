import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Eye, EyeOff, Share2 } from 'lucide-react';
import type { AuditSummary, CardTemplate, CardTheme, SubscriptionItem } from '../lib/types';
import { renderShareCard } from '../lib/cardRenderer';
import { generateShareText } from '../lib/exporters';

interface WrappedStudioProps {
  summary: AuditSummary;
  subs: SubscriptionItem[];
  onNotify: (msg: string) => void;
}

export const WrappedStudio: React.FC<WrappedStudioProps> = ({ summary, subs, onNotify }) => {
  const [template, setTemplate] = useState<CardTemplate>('receipt');
  const [theme, setTheme] = useState<CardTheme>('paper');
  const [hideAmounts, setHideAmounts] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const draw = () => {
      if (!canvasRef.current) return;
      renderShareCard(canvasRef.current, template, theme, summary, subs, hideAmounts);
    };
    draw();
    // Re-draw once web fonts finish loading for crisp typography
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(draw).catch(() => {});
    }
  }, [template, theme, summary, subs, hideAmounts]);

  const shareText = generateShareText(summary, hideAmounts);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `subwrapped-2026-${template}${hideAmounts ? '-private' : ''}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify('High-res PNG saved!');
    }, 'image/png');
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !('ClipboardItem' in window)) {
      handleDownload();
      return;
    }
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        onNotify('Card image copied to clipboard!');
      } catch {
        handleDownload();
      }
    }, 'image/png');
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedText(true);
      onNotify('Caption copied — ready to post!');
      setTimeout(() => setCopiedText(false), 1800);
    } catch {
      onNotify('Copy the caption text manually below.');
    }
  };

  const tweetIntent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;

  return (
    <div>
      <div className="workspace-header">
        <div>
          <p className="hero-kicker" style={{ marginBottom: 6 }}>
            Rendered locally on HTML5 Canvas · 2× Retina PNG
          </p>
          <h1 className="workspace-title">SubWrapped Share Studio</h1>
          <p className="workspace-meta">
            Post your 2026 autopsy without exposing your bank balance—toggle Privacy Mode anytime.
          </p>
        </div>
      </div>

      <div className="studio-layout">
        <div className="canvas-preview-stage">
          <canvas
            ref={canvasRef}
            className="canvas-preview-img"
            aria-label={`SubWrapped ${template} share card preview`}
          />
        </div>

        <aside className="studio-controls">
          <div>
            <p className="drawer-label">1. Card Format</p>
            <div className="template-grid">
              {(
                [
                  ['receipt', 'Thermal Receipt', '900 × 1480 · Iconic'],
                  ['poster', 'Story Poster', '9:16 · IG / TikTok'],
                  ['reset', '2027 Reset', '1:1 · Before / After'],
                  ['landscape', 'Social Card', '16:9 · X / LinkedIn'],
                ] as [CardTemplate, string, string][]
              ).map(([id, title, sub]) => (
                <button
                  key={id}
                  id={`tpl-${id}`}
                  type="button"
                  className={`option-tile ${template === id ? 'active' : ''}`}
                  onClick={() => setTemplate(id)}
                >
                  <strong>{title}</strong>
                  <span>{sub}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="drawer-label">2. Paper Theme</p>
            <div className="theme-row">
              {(
                [
                  ['paper', 'Cream', '#F6F2E9'],
                  ['obsidian', 'Obsidian', '#141412'],
                  ['risograph', 'Vermilion', '#D13D23'],
                ] as [CardTheme, string, string][]
              ).map(([id, label, color]) => (
                <button
                  key={id}
                  type="button"
                  className={`theme-swatch ${theme === id ? 'active' : ''}`}
                  onClick={() => setTheme(id)}
                >
                  <span className="swatch-dot" style={{ background: color }} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="toggle-row">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.88rem' }}>
                {hideAmounts ? <EyeOff size={15} /> : <Eye size={15} />}
                Privacy Mode (hide $)
              </div>
              <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                Shows grade, counts &amp; percentages only
              </p>
            </div>
            <button
              id="privacy-toggle-btn"
              type="button"
              role="switch"
              aria-checked={hideAmounts}
              aria-label="Toggle privacy mode to hide exact dollar amounts"
              className={`toggle-switch ${hideAmounts ? 'on' : ''}`}
              onClick={() => setHideAmounts((v) => !v)}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button id="download-png-btn" type="button" className="btn btn-primary btn-lg" onClick={handleDownload}>
              <Download size={16} />
              Download PNG Card
            </button>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyImage}>
                <Copy size={14} />
                Copy Image
              </button>
              <a
                href={tweetIntent}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                <Share2 size={14} />
                Post on X
              </a>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <p className="drawer-label" style={{ margin: 0 }}>Ready-to-post caption</p>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopyCaption}>
                {copiedText ? <Check size={13} /> : <Copy size={13} />}
                {copiedText ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="share-copy-box">{shareText}</div>
          </div>
        </aside>
      </div>
    </div>
  );
};
