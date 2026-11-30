import { zodResolver } from '@hookform/resolvers/zod';
import { act, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { FormProvider, type UseFormReturn, useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import { GeometryFields } from '../GeometryFields';
import { DEFAULT_FORM_VALUES, type GeofenceFormInput, geofenceFormSchema } from '../types';

let form: UseFormReturn<GeofenceFormInput>;

function Harness({ children }: { children: ReactNode }) {
  form = useForm<GeofenceFormInput>({
    resolver: zodResolver(geofenceFormSchema),
    defaultValues: { ...DEFAULT_FORM_VALUES, name: 'Depot', type: 'POLYGON' },
  });
  return <FormProvider {...form}>{children}</FormProvider>;
}

describe('GeometryFields', () => {
  it('says why a polygon the schema rejects cannot be saved', async () => {
    render(
      <Harness>
        <GeometryFields />
      </Harness>
    );
    expect(screen.queryByRole('alert')).toBeNull();

    // An open ring: the map editor never produces one, stored data might.
    act(() => {
      form.setValue('geometry', {
        type: 'Polygon',
        coordinates: [
          [
            [21, 52],
            [21.1, 52],
            [21.1, 52.1],
          ],
        ],
      });
    });
    // Submit, as the modal does: `geometry` is set, never registered, so only
    // a whole-form validation reports it.
    await act(() => form.handleSubmit(() => {})());

    expect(screen.getByRole('alert').textContent).toBe(
      'This outline cannot be saved. Redraw it: one closed outline, at most 500 points.'
    );
  });
});
