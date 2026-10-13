import { Component, type ReactNode } from 'react';
import { t } from '../../i18n';
import { Button } from './Button';

type State = { failed: boolean };

/**
 * The last guard around the app: a screen that throws while drawing shows this, a line
 * and Reload, instead of taking the whole page down to white. What was written is in the
 * record already; a reload reads it back.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Aura: a screen failed', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="min-h-[100dvh] grid place-items-center bg-canvas px-6 text-center">
        <div className="max-w-[420px]">
          <h1 className="font-display text-display-sm text-ink">{t('app.crashed')}</h1>
          <p className="mt-3 text-body text-ink-3">{t('app.crashedBody')}</p>
          <Button
            variant="primary"
            size="lg"
            icon="refresh"
            className="mt-8"
            onClick={() => location.reload()}
          >
            {t('app.reload')}
          </Button>
        </div>
      </div>
    );
  }
}
