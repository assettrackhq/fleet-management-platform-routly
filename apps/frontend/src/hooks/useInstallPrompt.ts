import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useIsNarrow } from './useMediaQuery';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISSED_KEY = 'routly.installPrompt.dismissedAt';

interface InstallPromptState extends ReturnType<typeof useInstallPrompt> {
  requestInstall(): void;
}

export const InstallPromptContext = createContext<InstallPromptState | null>(null);

export function useAppInstallPrompt() {
  const state = useContext(InstallPromptContext);
  if (!state) throw new Error('InstallPromptProvider is required');
  return state;
}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari() {
  const { userAgent, platform, maxTouchPoints } = navigator;
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
  return ios && /Safari/.test(userAgent) && !/CriOS|FxiOS|EdgiOS/.test(userAgent);
}

export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandalone);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISSED_KEY) !== null;
    } catch {
      return false;
    }
  });
  const prompting = useRef(false);
  const isPhone = useIsNarrow();

  useEffect(() => {
    const displayMode = window.matchMedia('(display-mode: standalone)');
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };
    const onDisplayMode = () => setInstalled(isStandalone());
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    displayMode.addEventListener('change', onDisplayMode);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      displayMode.removeEventListener('change', onDisplayMode);
    };
  }, []);

  const canPrompt = !installed && deferredPrompt !== null;
  const platform: 'prompt' | 'ios' | 'none' = canPrompt ? 'prompt' : isIosSafari() ? 'ios' : 'none';

  async function promptInstall() {
    if (!deferredPrompt || installed || prompting.current) return;
    prompting.current = true;
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } finally {
      setDeferredPrompt(null);
      prompting.current = false;
    }
  }

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // Storage may be blocked; dismissal still lasts for this visit.
    }
  }

  return { canPrompt, promptInstall, installed, dismissed, dismiss, platform, isPhone };
}
