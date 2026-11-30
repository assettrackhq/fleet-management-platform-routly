import { cases1 } from './intervalEngine.cases1.js';
import { cases2 } from './intervalEngine.cases2.js';
import { cases3 } from './intervalEngine.cases3.js';
import { describeIntegration, registerFixtures } from './intervalEngine.fixture.js';

describeIntegration('Interval engine', () => {
  registerFixtures();
  cases1();
  cases2();
  cases3();
});
