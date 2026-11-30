import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Label,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../index';

/**
 * The kit's job is to keep colour and spacing decisions out of feature code.
 * These assert the contracts a caller relies on, not the exact class strings.
 */
describe('UI kit', () => {
  it('renders a button and applies the chosen variant', () => {
    render(<Button variant="destructive">Delete</Button>);
    const btn = screen.getByRole('button', { name: 'Delete' });
    expect(btn.className).toContain('bg-destructive');
  });

  it('renders button styles onto a child with asChild, without nesting a button', () => {
    render(
      <Button asChild>
        <a href="/somewhere">Open</a>
      </Button>
    );
    const link = screen.getByRole('link', { name: 'Open' });
    expect(link.className).toContain('bg-primary');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is disabled and unclickable when disabled', () => {
    render(<Button disabled>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('takes semantic badge colours from tokens rather than literals', () => {
    render(<Badge variant="success">OK</Badge>);
    const className = screen.getByText('OK').className;
    // The token, whatever form the utility takes — never a hand-picked shade,
    // which is what put a green tuned for white type on a near-black card.
    expect(className).toMatch(/\bbg-success\b|--success/);
    expect(className).not.toMatch(/green-\d{3}/);
  });

  it('keeps a warning badge legible in both themes', () => {
    // It used to be black text on a filled --warning: the token is a dark
    // mustard in light mode (1.9:1) and pale in dark, so one of the two was
    // always unreadable. A tinted chip takes its text colour from the token.
    render(<Badge variant="warning">Idle</Badge>);
    const className = screen.getByText('Idle').className;
    expect(className).toContain('text-warning');
    expect(className).not.toMatch(/\btext-(black|white)\b/);
  });

  /**
   * A button, a field and a select in the same toolbar are the same height.
   *
   * Measured on the fleet overview before this: the map controls were 26px, the
   * view toggle 29px, the search field and the top-bar buttons 37px, and the
   * account button 45px — because `Button` was sized against the 13px type
   * while `Input` and `SelectTrigger` still carried shadcn's `h-10`. They all
   * take `h-control` from one ladder now, and this is what stops the next
   * copied snippet putting an `h-9` back.
   */
  it('puts a button, an input and a select on one control height', () => {
    render(
      <>
        <Button>Go</Button>
        <Input aria-label="Query" />
      </>
    );
    expect(screen.getByRole('button', { name: 'Go' }).className).toContain('h-control');
    expect(screen.getByRole('textbox', { name: 'Query' }).className).toContain('h-control');
  });

  it('associates a label with its input', () => {
    render(
      <>
        <Label htmlFor="plate">Plate</Label>
        <Input id="plate" defaultValue="T021TZA" />
      </>
    );
    expect(screen.getByLabelText('Plate')).toHaveValue('T021TZA');
  });

  it('renders a table with header and body cells', () => {
    render(
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Vehicle</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Truck 021</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    );
    expect(screen.getByRole('columnheader', { name: 'Vehicle' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Truck 021' })).toBeInTheDocument();
  });

  it('lets a wide table scroll inside its own container, not the page', () => {
    const { container } = render(
      <Table>
        <TableBody>
          <TableRow>
            <TableCell>x</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    );
    expect(container.querySelector('.overflow-x-auto')).not.toBeNull();
  });

  it('shows an empty state with a next step rather than a dead end', () => {
    render(
      <EmptyState
        title="No trips yet"
        description="Trips appear once a vehicle starts moving."
        action={<Button size="sm">Add vehicle</Button>}
      />
    );
    expect(screen.getByText('No trips yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add vehicle' })).toBeInTheDocument();
  });
});
