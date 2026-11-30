import { cases1 } from './unitSensors.cases1.js';
import { describeIntegration, registerFixtures } from './unitSensors.fixture.js';

describeIntegration('Unit sensors', () => {
  registerFixtures();
  cases1();
});
