import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to, ...rest }: { children: ReactNode; to: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
  useRouterState: () => '/dashboard/drivers',
}));

import { Button, PageBody, PageShell } from '@routly/ui';
import i18n from '@/i18n';
import { PageHeader } from '../PageHeader';

/**
 * Every page used to build its own title block, and they had drifted: some
 * carried a back arrow, subtitles inherited body size, and the gap to the
 * content below differed page to page. These assert the contract pages rely on.
 */
describe('PageHeader', () => {
  it('renders the title as the page heading', () => {
    render(<PageHeader title="Trip Logbook" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Trip Logbook' })).toBeInTheDocument();
  });

  it('shows a description when given one', () => {
    render(<PageHeader title="Drivers" description="55 drivers" />);
    expect(screen.getByText('55 drivers')).toBeInTheDocument();
  });

  it('omits the description entirely rather than leaving an empty line', () => {
    const { container } = render(<PageHeader title="Settings" />);
    expect(container.querySelectorAll('p')).toHaveLength(0);
  });

  it('links back only when a destination is given', () => {
    const { rerender } = render(<PageHeader title="Drivers" />);
    expect(screen.queryByRole('link')).toBeNull();

    rerender(<PageHeader title="Drivers" backTo="/dashboard" backLabel="Back to dashboard" />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/dashboard');
  });

  it('names the back control for screen readers', () => {
    render(<PageHeader title="Drivers" backTo="/dashboard" backLabel="Back to dashboard" />);
    expect(screen.getByLabelText('Back to dashboard')).toBeInTheDocument();
  });

  it("shows the back label in the reader's language, with no English fallback", async () => {
    await i18n.changeLanguage('ru');
    try {
      render(
        <PageHeader title="Fuel" backTo="/dashboard/fuel" backLabel={i18n.t('fuel.backToFuel')} />
      );
      const link = screen.getByRole('link', { name: 'Назад к топливу' });
      expect(link).toHaveTextContent('Назад к топливу');
      expect(link).not.toHaveTextContent('Back');
    } finally {
      await i18n.changeLanguage('en');
    }
  });

  it('places actions alongside the title', () => {
    render(<PageHeader title="Drivers" actions={<Button>Add Driver</Button>} />);
    expect(screen.getByRole('button', { name: 'Add Driver' })).toBeInTheDocument();
  });
});

describe('PageShell and PageBody', () => {
  it('gives the content a main landmark', () => {
    render(
      <PageShell>
        <PageBody>content</PageBody>
      </PageShell>
    );
    expect(screen.getByRole('main')).toHaveTextContent('content');
  });

  it('spaces sections without each page choosing its own margins', () => {
    // The rhythm lives here so pages cannot drift apart on it again.
    const { container } = render(<PageBody>x</PageBody>);
    expect(container.querySelector('main')?.className).toContain('[&>*+*]:mt-4');
  });

  it('constrains the measure only when asked', () => {
    const { container, rerender } = render(<PageBody>x</PageBody>);
    expect(container.querySelector('main')?.className).not.toContain('max-w-4xl');

    rerender(<PageBody narrow>x</PageBody>);
    expect(container.querySelector('main')?.className).toContain('max-w-4xl');
  });
});
