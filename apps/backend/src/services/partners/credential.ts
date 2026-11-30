import type { FastifyInstance } from 'fastify';

export interface CredentialCheck {
  ok: boolean;
  error: string | null;
}

/** Store (or replace) a sealed token with the result of its first check. */
export function saveCredential(
  fastify: FastifyInstance,
  partnerId: string,
  sealed: { ciphertext: string; hint: string },
  check: CredentialCheck
) {
  const fields = {
    ciphertext: sealed.ciphertext,
    hint: sealed.hint,
    lastCheckedAt: new Date(),
    lastCheckOk: check.ok,
    lastCheckError: check.error,
  };
  return fastify.prisma.partnerCredential.upsert({
    where: { partnerId },
    create: { partnerId, ...fields },
    update: fields,
    select: {
      hint: true,
      provider: true,
      lastCheckedAt: true,
      lastCheckOk: true,
      lastCheckError: true,
    },
  });
}

export function findCredential(fastify: FastifyInstance, partnerId: string) {
  return fastify.prisma.partnerCredential.findUnique({ where: { partnerId } });
}

export async function deleteCredential(fastify: FastifyInstance, partnerId: string): Promise<void> {
  await fastify.prisma.partnerCredential.delete({ where: { partnerId } });
}

export async function recordCredentialCheck(
  fastify: FastifyInstance,
  partnerId: string,
  check: CredentialCheck
): Promise<void> {
  await fastify.prisma.partnerCredential.update({
    where: { partnerId },
    data: {
      lastCheckedAt: new Date(),
      lastCheckOk: check.ok,
      lastCheckError: check.error,
    },
  });
}
