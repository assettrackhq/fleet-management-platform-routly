import { BUILTIN_SCORING as shared } from '@routly/shared';
import { BUILTIN_SCORING as engine } from 'fleet-telematics-analytics';
import { expect, it } from 'vitest';

it('keeps the engine copy of BUILTIN_SCORING identical to the shared one', () => {
  expect(engine).toEqual(shared);
});
