import { cases1 } from './driver-auto-id.cases1.js';
import { cases2 } from './driver-auto-id.cases2.js';
import { describeIntegration, registerFixtures } from './driver-auto-id.fixture.js';

describeIntegration('Driver Auto-Identification Integration', () => {
  registerFixtures();
  cases1();
  cases2();
});
