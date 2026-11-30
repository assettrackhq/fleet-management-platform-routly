import { describe } from 'vitest';
import { recordNotesAuditCases1 } from './recordNotesAuditCases1.js';
import { recordNotesFixture } from './recordNotesFixture.js';
import { recordNotesGrantCases } from './recordNotesGrantsCases.js';
import { recordNotesNotesCases1 } from './recordNotesNotesCases1.js';
import { recordNotesNotesCases2 } from './recordNotesNotesCases2.js';
import { recordNotesTimelineCases1 } from './recordNotesTimelineCases1.js';
import { recordNotesTimelineCases2 } from './recordNotesTimelineCases2.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Record notes and timelines', () => {
  recordNotesFixture();
  recordNotesNotesCases1();
  recordNotesNotesCases2();
  recordNotesAuditCases1();
  recordNotesTimelineCases1();
  recordNotesTimelineCases2();
  recordNotesGrantCases();
});
