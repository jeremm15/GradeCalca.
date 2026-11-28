import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    let displayMessage = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string; path?: string };
      if (parsed.error && parsed.operationType) {
        displayMessage = `${parsed.error} (${parsed.operationType} on ${parsed.path || 'unknown path'})`;
      }
    } catch {
      // keep raw message
    }

    return (
      <div className="min-h-screen bg-[#0D110F] text-[#E8EFEA] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[#141A17] border border-[#24302A] rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-3 text-red-400">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h2 className="text-lg font-semibold">Application Error</h2>
          </div>
          <p className="text-sm text-[#9FB0A5] leading-relaxed break-words">{displayMessage}</p>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            Reload Dashboard
          </button>
        </div>
      </div>
    );
  }
}
