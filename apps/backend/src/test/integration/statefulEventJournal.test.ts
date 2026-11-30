import { cases1 } from './statefulEventJournal.cases1.js';
import { describeIntegration, registerFixtures } from './statefulEventJournal.fixture.js';

describeIntegration('A custom event type in the journal', () => {
  registerFixtures();
  cases1();
});
