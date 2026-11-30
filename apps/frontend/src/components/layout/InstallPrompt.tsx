import { Share, X } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { ModalShell } from '@/components/ui';
import {
  InstallPromptContext,
  useAppInstallPrompt,
  useInstallPrompt,
} from '@/hooks/useInstallPrompt';

function IosInstructions() {
  return (
    <Trans
      i18nKey="nav.installIos"
      components={{
        share: <Share aria-hidden="true" className="inline size-4 align-text-bottom" />,
      }}
    />
  );
}

interface InstallPromptProviderProps {
  children: ReactNode;
}

export function InstallPromptProvider({ children }: InstallPromptProviderProps) {
  const state = useInstallPrompt();
  const { t } = useTranslation();
  const [showInstructions, setShowInstructions] = useState(false);
  const titleId = useId();
  function requestInstall() {
    if (state.installed) return;
    if (state.platform === 'ios') setShowInstructions(true);
    else void state.promptInstall().catch(() => {});
  }
  return (
    <InstallPromptContext.Provider value={{ ...state, requestInstall }}>
      {children}
      {showInstructions && !state.installed && (
        <ModalShell onClose={() => setShowInstructions(false)} labelledBy={titleId}>
          <div className="flex items-center justify-between gap-2 p-4">
            <h2 id={titleId} className="font-semibold">
              {t('nav.installApp')}
            </h2>
            <button
              type="button"
              className="flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-muted"
              aria-label={t('nav.installClose')}
              onClick={() => setShowInstructions(false)}
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
          <p className="px-4 pb-4 text-sm text-muted-foreground">
            <IosInstructions />
          </p>
        </ModalShell>
      )}
    </InstallPromptContext.Provider>
  );
}

export function InstallBanner() {
  const { t } = useTranslation();
  const state = useAppInstallPrompt();
  if (!state.isPhone || state.installed || state.dismissed || state.platform === 'none')
    return null;
  return (
    <aside
      aria-label={t('nav.installApp')}
      className="flex shrink-0 items-center gap-2 border-b border-border bg-card px-3 py-2 text-card-foreground"
    >
      <p className="min-w-0 flex-1 text-sm text-muted-foreground">
        {state.platform === 'ios' ? <IosInstructions /> : t('nav.installDescription')}
      </p>
      {state.platform === 'prompt' && (
        <button
          type="button"
          className="min-h-11 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground"
          onClick={state.requestInstall}
        >
          {t('nav.install')}
        </button>
      )}
      <button
        type="button"
        className="flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-muted"
        aria-label={t('nav.installClose')}
        onClick={state.dismiss}
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </aside>
  );
}
