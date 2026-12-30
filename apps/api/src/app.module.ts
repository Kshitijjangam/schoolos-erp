import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CommonModule } from './common/common.module';
import { Public } from './common/decorators';
import { PrismaService } from './common/prisma.service';
import { AcademicsModule } from './modules/academics/academics.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard, PermissionsGuard } from './modules/auth/guards';
import { CommsModule } from './modules/comms/comms.module';
import { ExamsModule } from './modules/exams/exams.module';
import { FinanceModule } from './modules/finance/finance.module';
import { InstitutionModule } from './modules/institution/institution.module';
import { LearningModule } from './modules/learning/learning.module';
import { OperationsModule } from './modules/operations/operations.module';
import { PeopleModule } from './modules/people/people.module';

@Controller('health')
class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', service: 'schoolos-api', database: 'connected', timestamp: new Date().toISOString() };
  }
}

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    CommonModule,
    AuthModule,
    InstitutionModule,
    PeopleModule,
    AcademicsModule,
    AttendanceModule,
    LearningModule,
    ExamsModule,
    FinanceModule,
    CommsModule,
    OperationsModule,
    AnalyticsModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
