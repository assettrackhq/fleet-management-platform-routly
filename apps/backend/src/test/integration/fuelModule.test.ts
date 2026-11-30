import { cases1 } from './fuelModule.cases1.js';
import { describeIntegration, registerFixtures } from './fuelModule.fixture.js';

describeIntegration('Fuel module integration', () => {
  registerFixtures();
  cases1();
});
