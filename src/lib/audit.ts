import { prisma } from "@/lib/prisma";

export async function logAudit(params: {
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: string;
}) {
  await prisma.auditLog.create({
    data: {
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      details: params.details,
    },
  });
}
