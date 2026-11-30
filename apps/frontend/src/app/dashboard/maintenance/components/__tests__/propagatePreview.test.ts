import { describe, expect, it } from 'vitest';
import { type DerivedPlanLike, previewPropagate, type TemplateLike } from '../propagatePreview';

const template: TemplateLike = {
  id: 'mt_oil',
  name: 'Oil change',
  notes: null,
  intervalKm: 15_000,
  intervalHours: null,
  intervalDays: 365,
  leadKm: 1_500,
  leadHours: null,
  leadDays: null,
  isEnabled: true,
};

function plan(partial: Partial<DerivedPlanLike> & { id: string }): DerivedPlanLike {
  return {
    sourceTemplateId: 'mt_oil',
    name: 'Oil change',
    notes: null,
    intervalKm: 15_000,
    intervalHours: null,
    intervalDays: 365,
    leadKm: 1_500,
    leadHours: null,
    leadDays: null,
    isEnabled: true,
    ...partial,
  };
}

describe('previewPropagate', () => {
  it('lists the patched fields a following plan would take', () => {
    const preview = previewPropagate(
      'mt_oil',
      template,
      { intervalKm: 20_000, name: 'Oil change, every 20k' },
      [plan({ id: 'p1' })]
    );
    // Both fields move: the plan still matches the template on both.
    expect(preview).toEqual([{ planId: 'p1', fields: ['intervalKm', 'name'] }]);
  });

  it('leaves a hand-tuned field alone', () => {
    const preview = previewPropagate('mt_oil', template, { intervalKm: 20_000 }, [
      plan({ id: 'p1', intervalKm: 12_000 }),
    ]);
    expect(preview).toEqual([]);
  });

  it('ignores plans stamped from another template', () => {
    const preview = previewPropagate('mt_oil', template, { intervalKm: 20_000 }, [
      plan({ id: 'p1', sourceTemplateId: 'mt_other' }),
      plan({ id: 'p2', sourceTemplateId: null }),
    ]);
    expect(preview).toEqual([]);
  });

  it('ignores fields outside the shared set', () => {
    const preview = previewPropagate(
      'mt_oil',
      template,
      { intervalKm: 20_000, lastServiceKm: 99_000 } as never,
      [plan({ id: 'p1' })]
    );
    expect(preview).toEqual([{ planId: 'p1', fields: ['intervalKm'] }]);
  });

  it('flags every changed field on a fully following plan', () => {
    const preview = previewPropagate(
      'mt_oil',
      template,
      { intervalDays: 180, leadKm: 2_000, isEnabled: false },
      [plan({ id: 'p1' })]
    );
    expect(preview).toEqual([{ planId: 'p1', fields: ['intervalDays', 'leadKm', 'isEnabled'] }]);
  });
});
