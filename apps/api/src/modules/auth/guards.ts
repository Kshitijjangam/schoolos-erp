import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthUser, RoleCode } from '@schoolos/types';
import { IS_PUBLIC_KEY, PERMISSIONS_KEY } from '../../common/decorators';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest();
    const authHeader: string | undefined = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid authorization token');
    }
    const token = authHeader.slice(7).trim();
    let payload: { sub: string; sid: string; institutionId: string };
    try {
      payload = this.jwtService.verify(token, {
        secret: process.env.JWT_ACCESS_SECRET || 'schoolos_dev_access_secret_key_change_in_prod_9876543210',
      });
    } catch {
      throw new UnauthorizedException('Access token expired or invalid');
    }

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      select: { id: true, revokedAt: true, expiresAt: true, userId: true },
    });
    if (!session || session.revokedAt || session.expiresAt < new Date() || session.userId !== payload.sub) {
      throw new UnauthorizedException('Session has been revoked or expired');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        institution: true,
        roles: {
          include: {
            role: {
              include: {
                permissions: { include: { permission: true } },
              },
            },
          },
        },
        student: { select: { id: true } },
        parent: { select: { id: true } },
        teacher: { select: { id: true } },
        staff: { select: { id: true } },
      },
    });
    if (!user || !user.isActive || user.deletedAt) {
      throw new UnauthorizedException('Account is inactive or removed');
    }

    const roles = user.roles.map((ur) => ur.role.code as RoleCode);
    const primaryRole =
      (user.roles.find((ur) => ur.isPrimary)?.role.code as RoleCode) || roles[0];
    const permissionSet = new Set<string>();
    for (const ur of user.roles) {
      for (const rp of ur.role.permissions) {
        permissionSet.add(rp.permission.code);
      }
    }

    // Super admin may explicitly scope to another institution via X-Institution-Id header.
    const overrideInst = req.headers['x-institution-id'];
    const effectiveInstitutionId =
      roles.includes('SUPER_ADMIN') && typeof overrideInst === 'string' && overrideInst.trim()
        ? overrideInst.trim()
        : user.institutionId;

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      institutionId: effectiveInstitutionId,
      institutionName: user.institution.name,
      institutionShortName: user.institution.shortName,
      primaryRole,
      roles,
      permissions: Array.from(permissionSet),
      mfaEnabled: user.mfaEnabled,
      preferredLanguage: (user.preferredLanguage === 'mr' ? 'mr' : 'en'),
      studentId: user.student?.id ?? null,
      parentId: user.parent?.id ?? null,
      teacherId: user.teacher?.id ?? null,
      staffId: user.staff?.id ?? null,
    };

    req.user = authUser;
    req.sessionId = session.id;
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const req = context.switchToHttp().getRequest();
    const user: AuthUser | undefined = req.user;
    if (!user) throw new UnauthorizedException();
    if (user.roles.includes('SUPER_ADMIN') || user.permissions.includes('super_admin.all')) {
      return true;
    }
    const ok = required.every((perm) => user.permissions.includes(perm));
    if (!ok) {
      throw new ForbiddenException(`Missing required permission: ${required.join(', ')}`);
    }
    return true;
  }
}
