import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { ApiKeyTable } from '../ApiKeyTable';

describe('ApiKeyTable', () => {
  it('shows a failed request as a failure with a retry, not as "no keys"', () => {
    const onRetry = vi.fn();
    render(<ApiKeyTable keys={[]} hasFailed onRetry={onRetry} onRevoke={vi.fn()} />);

    expect(screen.getByText(i18n.t('common.error'))).toBeInTheDocument();
    expect(screen.queryByText(i18n.t('apiKeys.empty'))).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: i18n.t('fleet.tryAgain') }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('still says there are no keys when the answer is an empty list', () => {
    render(<ApiKeyTable keys={[]} hasFailed={false} onRetry={vi.fn()} onRevoke={vi.fn()} />);

    expect(screen.getByText(i18n.t('apiKeys.empty'))).toBeInTheDocument();
  });
});
