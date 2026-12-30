import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { AuditService } from './audit.service';
import { NotificationDispatcherService } from './notifications.service';

@Global()
@Module({
  providers: [PrismaService, AuditService, NotificationDispatcherService],
  exports: [PrismaService, AuditService, NotificationDispatcherService],
})
export class CommonModule {}
