import { Component } from 'react';
import { AlertTriangle } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('SPRS Application Error Boundary caught an exception:', error, errorInfo);
  }

  handleReload = () => {
    window.location.href = '/dashboard';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          padding: '24px',
          fontFamily: 'Inter, system-ui, sans-serif',
          background: 'var(--bg-main, #f8fafc)',
          color: 'var(--text-main, #0f172a)',
          textAlign: 'center'
        }}>
          <div style={{
            background: 'var(--bg-card, #ffffff)',
            border: '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '16px',
            padding: '40px',
            maxWidth: '520px',
            boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}><AlertTriangle size={64} color="#f58220" /></div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '8px', color: '#0f172a' }}>
              SPRS Application Recovered
            </h1>
            <p style={{ fontSize: '0.92rem', color: '#64748b', marginBottom: '24px', lineHeight: 1.6 }}>
              The system encountered a unexpected state while loading this view. Click below to return safely to your dashboard.
            </p>
            {this.state.error && (
              <div style={{
                background: '#f1f5f9',
                color: '#475569',
                fontSize: '0.75rem',
                fontFamily: 'monospace',
                padding: '12px',
                borderRadius: '8px',
                marginBottom: '24px',
                maxHeight: '120px',
                overflowY: 'auto',
                textAlign: 'left'
              }}>
                {this.state.error.toString()}
              </div>
            )}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-lpu font-bold"
                onClick={this.handleReload}
              >
                Return to Dashboard
              </button>
              <button
                type="button"
                className="btn btn-secondary font-bold"
                onClick={() => window.location.reload()}
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
