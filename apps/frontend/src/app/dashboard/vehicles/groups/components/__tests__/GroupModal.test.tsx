// The demo backend this screen fetches from; see vitest.setup.ts.
import '@routly/mocks/node';
import { groups } from '@routly/mocks';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useGroup } from '@/hooks';
import type { GroupResponse } from '@/lib/api/groups';
import { createWrapper } from '@/test/utils';
import { GroupModal } from '../GroupModal';

vi.mock('@/hooks/useRole', () => ({
  useRole: () => ({
    role: 'ADMIN',
    isLoading: false,
    isAtLeast: () => true,
    isAdmin: true,
    isSuperAdmin: false,
  }),
}));

/** The page's wiring: the modal opens at once, the group's details arrive later. */
function EditGroup({ id }: { id: string }) {
  const { data } = useGroup(id);
  return (
    <GroupModal
      isOpen
      isEditing
      group={data as GroupResponse | undefined}
      onClose={() => {}}
      onSubmit={async () => {}}
    />
  );
}

describe('editing a group', () => {
  it('fills the form with the group once it loads, and offers no save before', async () => {
    const group = groups[0];
    render(<EditGroup id={group.id} />, { wrapper: createWrapper() });

    // Before the group arrives there is no form to save.
    expect(screen.getByText('Edit group')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();

    expect(await screen.findByDisplayValue(group.name)).toBeInTheDocument();
    expect(screen.getByDisplayValue(group.description ?? '')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });
});

describe('the group dialog', () => {
  it('is named by its heading, closes once on Escape and gives the page its scroll back', () => {
    const onClose = vi.fn();
    const props = { onClose, onSubmit: async () => {} };
    const { rerender } = render(<GroupModal isOpen {...props} />, { wrapper: createWrapper() });

    expect(screen.getByRole('dialog', { name: 'New group' })).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(<GroupModal isOpen={false} {...props} />);
    expect(document.body.style.overflow).toBe('');
  });
});
