import { cases1 } from './devices.cases1.js';
import { describeIntegration, registerFixtures } from './devices.fixture.js';

describeIntegration('Devices API', () => {
  registerFixtures();
  cases1();
});
