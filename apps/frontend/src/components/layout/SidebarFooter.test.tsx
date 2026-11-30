import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SidebarFooter } from './SidebarFooter';

vi.mock('@/hooks', () => ({ useUnreadCount: () => ({ data: { count: 0 } }) }));
vi.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ resolvedTheme: 'dark', setTheme: vi.fn() }),
}));
vi.mock('@/components/layout/NotificationDropdown', () => ({
  NotificationDropdown: ({ trigger }: { trigger: ReactNode }) => trigger,
}));
vi.mock('@/components/layout/LanguageSwitcher', () => ({
  LanguageSwitcher: ({ trigger }: { trigger: ReactNode }) => trigger,
}));
vi.mock('./SidebarUser', () => ({ SidebarUser: () => null }));

describe('SidebarFooter', () => {
  it('names the theme toggle on the collapsed rail', () => {
    render(<SidebarFooter isCollapsed />);
    expect(screen.getByRole('button', { name: 'Appearance' })).toBeInTheDocument();
  });
});
