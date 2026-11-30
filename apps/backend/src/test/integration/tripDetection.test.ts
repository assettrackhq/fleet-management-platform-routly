import { cases1 } from './tripDetection.cases1.js';
import { describeIntegration, registerFixtures } from './tripDetection.fixture.js';

describeIntegration('Trip detection integration', () => {
  registerFixtures();
  cases1();
});
