import { cases1 } from './responseContracts.cases1.js';
import { describeIntegration, registerFixtures } from './responseContracts.fixture.js';

describeIntegration('Response contracts: commands, provider webhook, events, trips', () => {
  registerFixtures();
  cases1();
});
