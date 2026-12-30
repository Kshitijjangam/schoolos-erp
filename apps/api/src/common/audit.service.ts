import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

export interface AuditInput {
  institutionId: string;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(input: AuditInput) {
    try {
      await this.prisma.auditLog.create({
        data: {
          institutionId: input.institutionId,
          actorId: input.actorId ?? null,
          action: input.action,
          entityType: input.entityType,
          entityId: input.entityId ?? null,
          metadataJson: (input.metadata ?? undefined) as any,
          ipAddress: input.ipAddress ?? null,
        },
      });
    } catch {
      // Never break business transactions if non-critical metadata logging fails;
      // critical mutations pass prisma tx directly when strict atomicity is required.
    }
  }
}
