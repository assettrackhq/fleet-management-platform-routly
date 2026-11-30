import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../Tabs';

function Strip() {
  return (
    <Tabs defaultValue="general">
      <TabsList>
        <TabsTrigger value="general">General</TabsTrigger>
        <TabsTrigger value="fuel">Fuel</TabsTrigger>
        <TabsTrigger value="sensors">Sensors</TabsTrigger>
      </TabsList>
      <TabsContent value="general">General panel</TabsContent>
      <TabsContent value="fuel">Fuel panel</TabsContent>
      <TabsContent value="sensors">Sensors panel</TabsContent>
    </Tabs>
  );
}

describe('Tabs', () => {
  it('ties the open tab and its panel to each other', () => {
    render(<Strip />);
    const tab = screen.getByRole('tab', { name: 'General' });
    const panel = screen.getByRole('tabpanel');
    expect(tab).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveAttribute('aria-labelledby', tab.id);
  });

  it('keeps only the open tab in the Tab order', () => {
    render(<Strip />);
    expect(screen.getByRole('tab', { name: 'General' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: 'Fuel' })).toHaveAttribute('tabindex', '-1');
  });

  it('moves and opens with the arrow keys, Home and End', () => {
    render(<Strip />);
    const general = screen.getByRole('tab', { name: 'General' });
    general.focus();

    fireEvent.keyDown(general, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Fuel' })).toHaveFocus();
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Fuel panel');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Fuel' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Sensors' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Sensors' }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'General' })).toHaveFocus();

    fireEvent.keyDown(general, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'Sensors' })).toHaveFocus();

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Sensors' }), { key: 'Home' });
    expect(screen.getByRole('tabpanel')).toHaveTextContent('General panel');
  });
});
