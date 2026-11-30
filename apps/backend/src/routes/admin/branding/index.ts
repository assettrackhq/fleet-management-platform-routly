import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { responseSchemas } from '../../../lib/openapi/response.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import {
  clearLogoUrl,
  getBrandingSettings,
  setBrandingSettings,
} from '../../../services/branding.js';
import { deleteLogo, LogoUploadError, uploadLogo } from '../../../services/logoUpload.js';
import { brandingSettingsSchema } from './schemas.js';

/** The settings as GET sends them: every field the PDF/report UI reads. */
const brandingSettingsResponseSchema = z.looseObject({
  logoUrl: z.string().optional(),
  primaryColor: z.string(),
  secondaryColor: z.string(),
  companyName: z.string().optional(),
  companyAddress: z.string().optional(),
  companyPhone: z.string().optional(),
  companyEmail: z.string().optional(),
  footerText: z.string().optional(),
  showPageNumbers: z.boolean(),
  showGeneratedDate: z.boolean(),
});

const brandingGetResponses = responseSchemas({ 200: brandingSettingsResponseSchema });

const brandingUpdateResponses = responseSchemas({
  200: z.looseObject({ settings: brandingSettingsResponseSchema, message: z.string() }),
});

const logoUploadResponses = responseSchemas({
  200: z.looseObject({ logoUrl: z.string(), message: z.string() }),
});

const logoDeleteResponses = responseSchemas({
  200: z.looseObject({ message: z.string() }),
});

export default async function brandingRoutes(fastify: FastifyInstance) {
  const { requireAdmin } = fastify;

  /**
   * GET /v1/admin/branding
   * Get branding settings
   */
  fastify.get(
    '/v1/admin/branding',
    {
      preHandler: [requireAdmin],
      schema: {
        operationId: 'getBranding',
        summary: 'Get report branding settings',
        description:
          'Returns the organization branding used on PDF reports: logo URL, colors, company details and footer options. Requires ADMIN role.',
        tags: ['admin', 'branding'],
        response: brandingGetResponses.response,
      },
      config: { responseSchemas: brandingGetResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const settings = await getBrandingSettings(fastify, organizationId);
      return reply.send(settings);
    }
  );

  /**
   * POST /v1/admin/branding
   * Update branding settings
   */
  fastify.post(
    '/v1/admin/branding',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ body: brandingSettingsSchema }),
        operationId: 'updateBranding',
        summary: 'Update report branding settings',
        description:
          'Sets the provided branding fields for the organization; omitted fields keep their value. Audited. Requires ADMIN role.',
        tags: ['admin', 'branding'],
        response: brandingUpdateResponses.response,
      },
      config: { responseSchemas: brandingUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const data = brandingSettingsSchema.parse(request.body);
      const previous = await getBrandingSettings(fastify, organizationId);
      const settings = await setBrandingSettings(fastify, data, organizationId);

      auditLog(fastify, {
        action: AuditAction.BRANDING_UPDATED,
        actor: buildAuditActor(request),
        target: { type: 'branding', id: organizationId || 'default' },
        changes: {
          before: previous as unknown as Record<string, unknown>,
          after: settings as unknown as Record<string, unknown>,
        },
        result: 'success',
      });
      return reply.send({ settings, message: 'Branding settings updated' });
    }
  );

  /**
   * POST /v1/admin/branding/logo
   * Upload logo
   */
  fastify.post(
    '/v1/admin/branding/logo',
    {
      preHandler: [requireAdmin],
      schema: {
        operationId: 'uploadBrandingLogo',
        summary: 'Upload the company logo',
        description:
          'Accepts a multipart image upload, stores it as the organization logo for PDF reports and returns its URL; answers 400 for a missing or invalid file. Audited. Requires ADMIN role.',
        tags: ['admin', 'branding'],
        consumes: ['multipart/form-data'],
        response: logoUploadResponses.response,
      },
      config: { responseSchemas: logoUploadResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);

      try {
        const file = await request.file();
        if (!file) {
          return reply.code(400).send({ error: 'No file uploaded' });
        }

        const logoUrl = await uploadLogo(file, organizationId || 'default');
        await setBrandingSettings(fastify, { logoUrl }, organizationId);

        auditLog(fastify, {
          action: AuditAction.BRANDING_UPDATED,
          actor: buildAuditActor(request),
          target: { type: 'branding', id: organizationId || 'default' },
          changes: { after: { logoUrl } },
          result: 'success',
        });

        return reply.send({ logoUrl, message: 'Logo uploaded successfully' });
      } catch (error) {
        if (error instanceof LogoUploadError) {
          return reply.code(400).send({ error: error.message });
        }
        throw error;
      }
    }
  );

  /**
   * DELETE /v1/admin/branding/logo
   * Delete logo
   */
  fastify.delete(
    '/v1/admin/branding/logo',
    {
      preHandler: [requireAdmin],
      schema: {
        operationId: 'deleteBrandingLogo',
        summary: 'Delete the company logo',
        description:
          'Removes the stored organization logo and clears the logo URL from the branding settings. Audited. Requires ADMIN role.',
        tags: ['admin', 'branding'],
        response: logoDeleteResponses.response,
      },
      config: { responseSchemas: logoDeleteResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      await deleteLogo(organizationId || 'default');
      await clearLogoUrl(fastify, organizationId);

      auditLog(fastify, {
        action: AuditAction.BRANDING_UPDATED,
        actor: buildAuditActor(request),
        target: { type: 'branding', id: organizationId || 'default' },
        changes: { after: { logoUrl: null } },
        result: 'success',
      });

      return reply.send({ message: 'Logo deleted successfully' });
    }
  );
}
