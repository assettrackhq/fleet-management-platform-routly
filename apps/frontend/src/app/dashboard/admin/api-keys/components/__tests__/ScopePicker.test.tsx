import type { ApiScope } from '@routly/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { scopesForRole } from '../../scopes';
import { ScopePicker } from '../ScopePicker';

/**
 * The picker offers what the server will accept for the chosen role, and no
 * more: a scope the role cannot hold is visible but cannot be ticked, and
 * lowering the role takes those scopes back off the grant.
 */

function picker(role: 'USER' | 'MANAGER' | 'ADMIN', value: ApiScope[] = ['read']) {
  const onChange = vi.fn();
  render(<ScopePicker role={role} value={value} onChange={onChange} />);
  return {
    onChange,
    box: (scope: string) => screen.getByRole('checkbox', { name: new RegExp(scope) }),
  };
}

describe('ScopePicker', () => {
  it('disables what a MANAGER key cannot hold', () => {
    const { box } = picker('MANAGER');
    expect(box('commands:control')).toBeDisabled();
    expect(box('^Administration')).toBeDisabled();
    expect(box('^Commands')).toBeEnabled();
  });

  it('offers vehicle control to an ADMIN key, marked as dangerous', () => {
    const { box } = picker('ADMIN');
    expect(box('commands:control')).toBeEnabled();
    expect(screen.getByText('Can stop a vehicle')).toHaveClass('text-warning');
  });

  it('adds and removes a scope', () => {
    const { onChange, box } = picker('ADMIN', ['read']);
    fireEvent.click(box('^Write'));
    expect(onChange).toHaveBeenLastCalledWith(['read', 'write']);
    fireEvent.click(box('^Read'));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
});

describe('scopesForRole', () => {
  it('drops what a lower role cannot hold', () => {
    expect(scopesForRole(['read', 'commands', 'commands:control', 'admin'], 'MANAGER')).toEqual([
      'read',
      'commands',
    ]);
    expect(scopesForRole(['read', 'write', 'commands'], 'USER')).toEqual(['read', 'write']);
  });
});
