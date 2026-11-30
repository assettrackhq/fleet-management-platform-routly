import { cases1 } from './eventSensorCapture.cases1.js';
import { describeIntegration, registerFixtures } from './eventSensorCapture.fixture.js';

describeIntegration('Sensor values captured with an event', () => {
  registerFixtures();
  cases1();
});
