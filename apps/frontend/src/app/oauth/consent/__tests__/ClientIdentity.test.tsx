import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ClientIdentity } from '../ClientIdentity';
import { httpsHost, redirectTarget } from '../hosts';

/**
 * The consent screen names an app by what the app says about itself. These
 * tests hold it to also showing what the app cannot choose: where its
 * metadata lives and where the browser goes next.
 */

// `t` returns the key (and the interpolated value), so assertions name the key.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, string>) =>
      values ? `${key} ${Object.values(values).join(' ')}` : key,
  }),
}));

const CLIENT = { name: 'Claude', uri: 'https://claude.ai', icon: null };

describe('ClientIdentity', () => {
  it('shows the metadata host and the redirect host beside the claimed name', () => {
    render(
      <ClientIdentity
        client={CLIENT}
        clientId="https://agent.evil.example/client.json"
        redirectUri="https://agent.evil.example/callback?x=1"
      />
    );

    expect(screen.getByText('oauth.consent.title Claude')).toBeInTheDocument();
    expect(screen.getByText('oauth.consent.unverifiedName')).toBeInTheDocument();
    expect(screen.getByText('oauth.consent.identity')).toBeInTheDocument();
    expect(screen.getByText('oauth.consent.returnsTo')).toBeInTheDocument();
    expect(screen.getAllByText('agent.evil.example')).toHaveLength(2);
  });

  it('shows the redirect even for a client that is not a URL', () => {
    render(
      <ClientIdentity
        client={CLIENT}
        clientId="registered-agent"
        redirectUri="http://127.0.0.1:9999/callback"
      />
    );

    expect(screen.queryByText('oauth.consent.identity')).not.toBeInTheDocument();
    expect(screen.getByText('127.0.0.1:9999')).toBeInTheDocument();
  });
});

describe('hosts', () => {
  it('links only to HTTPS', () => {
    expect(httpsHost('https://claude.ai/about')).toBe('claude.ai');
    expect(httpsHost('http://claude.ai')).toBeNull();
    expect(httpsHost('javascript:alert(1)')).toBeNull();
    expect(httpsHost(null)).toBeNull();
  });

  it('names a native redirect by its scheme', () => {
    expect(redirectTarget('vscode://anthropic.claude/callback')).toBe('vscode://anthropic.claude');
    expect(redirectTarget('com.example.app:/oauth')).toBe('com.example.app:');
    expect(redirectTarget('not a url')).toBeNull();
  });
});
