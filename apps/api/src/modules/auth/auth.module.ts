import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { RelationshipService } from '../../common/relationship.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard, PermissionsGuard } from './guards';

@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, PermissionsGuard, RelationshipService],
  exports: [AuthService, JwtAuthGuard, PermissionsGuard, RelationshipService, JwtModule],
})
export class AuthModule {}
