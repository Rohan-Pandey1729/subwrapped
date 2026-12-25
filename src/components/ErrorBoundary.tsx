import React from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';
import { APP_CONFIG } from '../lib/config';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch() {
    // Intentionally do not transmit errors externally to keep zero-telemetry privacy promise.
  }

  handleReset = () => {
    this.setState({ hasError: false });
  };

  handleWipeAndReload = () => {
    try {
      localStorage.removeItem(APP_CONFIG.storageKey);
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="main-content" style={{ maxWidth: 560, textAlign: 'center', paddingTop: 96 }}>
          <p className="hero-kicker">Something tripped locally</p>
          <h1 className="workspace-title" style={{ marginBottom: 12 }}>
            Your browser hit an unexpected snag.
          </h1>
          <p className="hero-subtitle" style={{ margin: '0 auto 24px' }}>
            Nothing left your device. You can retry safely or clear your local saved audit to start fresh.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={this.handleReset}>
              <RefreshCw size={15} />
              Try Again
            </button>
            <button type="button" className="btn btn-secondary" onClick={this.handleWipeAndReload}>
              <Trash2 size={15} />
              Clear Local Data &amp; Reload
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
