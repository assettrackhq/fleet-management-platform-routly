import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppInstallPrompt } from '@/hooks/useInstallPrompt';
import { InstallBanner, InstallPromptProvider } from './InstallPrompt';

const dismissedKey = 'routly.installPrompt.dismissedAt';
let standalone = false;
let phone = true;
let displayModeChanges: EventTarget;

function InstallMenuAction() {
  const state = useAppInstallPrompt();
  if (state.installed || state.platform === 'none') return null;
  return (
    <button type="button" onClick={state.requestInstall}>
      Install app
    </button>
  );
}

function renderInstall() {
  return render(
    <InstallPromptProvider>
      <InstallBanner />
      <InstallMenuAction />
    </InstallPromptProvider>
  );
}

function offerInstall(userChoice = Promise.resolve({ outcome: 'dismissed', platform: 'web' })) {
  const prompt = vi.fn().mockResolvedValue(undefined);
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt,
    userChoice,
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return { event, prompt };
}

beforeEach(() => {
  localStorage.removeItem(dismissedKey);
  standalone = false;
  phone = true;
  displayModeChanges = new EventTarget();
  vi.stubGlobal(
    'navigator',
    Object.create(navigator, {
      userAgent: { configurable: true, get: () => 'Chrome Android' },
      platform: { configurable: true, get: () => 'Linux' },
      maxTouchPoints: { configurable: true, get: () => 1 },
    })
  );
  vi.spyOn(window, 'matchMedia').mockImplementation((media) => ({
    media,
    matches: media === '(display-mode: standalone)' ? standalone : phone,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: displayModeChanges.addEventListener.bind(displayModeChanges),
    removeEventListener: displayModeChanges.removeEventListener.bind(displayModeChanges),
    dispatchEvent: displayModeChanges.dispatchEvent.bind(displayModeChanges),
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('PWA installation', () => {
  it('defers the browser prompt until Install is tapped and clears it after userChoice', async () => {
    let choose: (choice: { outcome: string; platform: string }) => void = () => {};
    const userChoice = new Promise<{ outcome: string; platform: string }>((resolve) => {
      choose = resolve;
    });
    renderInstall();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    const { event, prompt } = offerInstall(userChoice);
    expect(event.defaultPrevented).toBe(true);
    expect(prompt).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Install' }));
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.getByRole('complementary')).toBeInTheDocument();
    await act(async () => {
      choose({ outcome: 'dismissed', platform: 'web' });
    });
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('hides the banner and menu in standalone display mode, even after beforeinstallprompt', () => {
    standalone = true;
    renderInstall();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
    offerInstall();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('hides install UI when already installed via iOS standalone', () => {
    Object.defineProperty(navigator, 'standalone', { configurable: true, value: true });
    renderInstall();
    offerInstall();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it.each(['appinstalled', 'display mode change'])('hides install UI after %s', (signal) => {
    renderInstall();
    offerInstall();
    expect(screen.getByRole('complementary')).toBeInTheDocument();
    act(() => {
      if (signal === 'appinstalled') window.dispatchEvent(new Event('appinstalled'));
      else {
        standalone = true;
        displayModeChanges.dispatchEvent(new Event('change'));
      }
    });
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('persists dismissal across mounts while keeping installation available from the menu', async () => {
    const first = renderInstall();
    offerInstall();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss install instructions' }));
    expect(localStorage.getItem(dismissedKey)).not.toBeNull();
    first.unmount();
    renderInstall();
    const { prompt } = offerInstall();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Install app' }));
    await waitFor(() => expect(prompt).toHaveBeenCalledOnce());
  });

  it('shows home screen instructions on iPhone Safari without a prompt event, but not CriOS', () => {
    const userAgent = vi.spyOn(navigator, 'userAgent', 'get');
    userAgent.mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1'
    );
    const safari = renderInstall();
    expect(screen.getByRole('complementary')).toHaveTextContent('Add to Home Screen');
    safari.unmount();
    userAgent.mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) CriOS/130.0 Mobile/15E148 Safari/604.1'
    );
    renderInstall();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByText(/Add to Home Screen/)).not.toBeInTheDocument();
  });

  it.each(['iPad', 'iPod', 'MacIntel'])('shows Share instructions for Safari on %s', (device) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(`${device} Version/18 Safari/605`);
    if (device === 'MacIntel') {
      vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
      vi.spyOn(navigator, 'maxTouchPoints', 'get').mockReturnValue(5);
    }
    renderInstall();
    expect(screen.getByRole('complementary')).toHaveTextContent('Add to Home Screen');
    expect(screen.queryByRole('button', { name: 'Install' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss install instructions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Install app' }));
    expect(screen.getByRole('dialog', { name: 'Install app' })).toHaveTextContent(
      'Add to Home Screen'
    );
  });

  it.each(['FxiOS', 'EdgiOS'])('does not show Safari instructions in %s', (browser) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(`iPhone Safari/605 ${browser}/100`);
    renderInstall();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('keeps the banner off larger screens while offering installation in the menu', () => {
    phone = false;
    renderInstall();
    offerInstall();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Install app' })).toBeInTheDocument();
  });

  it('can dismiss the banner when localStorage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    renderInstall();
    offerInstall();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss install instructions' }));
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });
});
