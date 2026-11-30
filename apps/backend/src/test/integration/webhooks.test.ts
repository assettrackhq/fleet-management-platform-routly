import { describeIntegration, registerOutboundFixtures } from './webhooks/context.js';
import { deliveryCases } from './webhooks/delivery.js';
import { ingestResolutionCases } from './webhooks/ingestResolution.js';
import { managementCases } from './webhooks/management.js';

describeIntegration('Outbound Webhooks Integration', () => {
  registerOutboundFixtures();
  deliveryCases();
  managementCases();
  ingestResolutionCases();
});
