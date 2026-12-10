import { Component, ErrorInfo, ReactNode } from 'react';
import i18n from '../i18n';

// Catches crashes in any page so the owner sees a clear message and a
// reload button instead of a blank white screen.
interface State {
  error: Error | null;
}

export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error('Page crashed:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    // A failed lazy-loaded page after a new deploy: a reload fetches the new files.
    const isChunkError = /Loading chunk|dynamically imported module|Importing a module script failed/i.test(this.state.error.message);

    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-lg">
        <div className="bg-surface-card rounded-2xl p-lg custom-shadow max-w-sm w-full text-center">
          <span className="material-symbols-outlined text-error" style={{ fontSize: 40 }}>error</span>
          <h1 className="font-headline-sm text-headline-sm mt-2">
            {isChunkError ? i18n.t('crash.newVersion') : i18n.t('crash.title')}
          </h1>
          <p className="text-body-sm text-on-surface-variant mt-2">
            {isChunkError ? i18n.t('crash.newVersionBody') : i18n.t('crash.body')}
          </p>
          <div className="flex gap-2 mt-lg">
            <button
              onClick={() => {
                this.setState({ error: null });
                window.location.assign('/');
              }}
              className="flex-1 py-3 rounded-full bg-surface-container font-label-md text-label-md"
            >
              {i18n.t('crash.goHome')}
            </button>
            <button
              onClick={() => window.location.reload()}
              className="flex-1 py-3 rounded-full bg-primary text-on-primary font-label-md text-label-md"
            >
              {i18n.t('crash.reload')}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
