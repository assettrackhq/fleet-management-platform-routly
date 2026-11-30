import { cases1 } from './eventTriggerShapes.cases1.js';
import { describeIntegration, registerFixtures } from './eventTriggerShapes.fixture.js';

describeIntegration('Event types created through the API fire on ingest', () => {
  registerFixtures();
  cases1();
});
