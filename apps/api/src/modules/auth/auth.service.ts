import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { authenticator } from 'otplib';
import { AuthUser, RoleCode } from '@schoolos/types';
import { AuditService } from '../../common/audit.service';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly audit: AuditService,
  ) {}

  private hashToken(token: string) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private async buildAuthUser(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        institution: true,
        roles: {
          include: {
            role: { include: { permissions: { include: { permission: true } } } },
          },
        },
        student: { select: { id: true } },
        parent: { select: { id: true } },
        teacher: { select: { id: true } },
        staff: { select: { id: true } },
      },
    });
    const roles = user.roles.map((ur) => ur.role.code as RoleCode);
    const primaryRole = (user.roles.find((ur) => ur.isPrimary)?.role.code as RoleCode) || roles[0];
    const permSet = new Set<string>();
    user.roles.forEach((ur) => ur.role.permissions.forEach((rp) => permSet.add(rp.permission.code)));

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      institutionId: user.institutionId,
      institutionName: user.institution.name,
      institutionShortName: user.institution.shortName,
      primaryRole,
      roles,
      permissions: Array.from(permSet),
      mfaEnabled: user.mfaEnabled,
      preferredLanguage: user.preferredLanguage === 'mr' ? 'mr' : 'en',
      studentId: user.student?.id ?? null,
      parentId: user.parent?.id ?? null,
      teacherId: user.teacher?.id ?? null,
      staffId: user.staff?.id ?? null,
    };
  }

  async login(
    email: string,
    password: string,
    mfaCode?: string,
    userAgent?: string,
    ipAddress?: string,
  ) {
    const user = await this.prisma.user.findFirst({
      where: { email: email.trim().toLowerCase(), isActive: true, deletedAt: null },
      include: { institution: true },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      await this.audit.log({
        institutionId: user.institutionId,
        actorId: user.id,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'User',
        entityId: user.id,
        ipAddress,
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.mfaEnabled && user.mfaSecret) {
      if (!mfaCode) {
        return { mfaRequired: true, email: user.email };
      }
      const verified = authenticator.verify({ token: mfaCode, secret: user.mfaSecret });
      if (!verified) {
        throw new UnauthorizedException('Invalid MFA verification code');
      }
    }

    const refreshToken = crypto.randomBytes(40).toString('hex');
    const ttlDays = Number(process.env.JWT_REFRESH_TTL_DAYS || 7);
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: this.hashToken(refreshToken),
        userAgent: userAgent?.slice(0, 255),
        ipAddress,
        expiresAt,
      },
    });

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const accessToken = this.jwtService.sign(
      { sub: user.id, sid: session.id, institutionId: user.institutionId },
      {
        secret: process.env.JWT_ACCESS_SECRET || 'schoolos_dev_access_secret_key_change_in_prod_9876543210',
        expiresIn: (process.env.JWT_ACCESS_TTL || '2h') as any,
      },
    );

    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'Session',
      entityId: session.id,
      ipAddress,
    });

    const authUser = await this.buildAuthUser(user.id);
    return {
      mfaRequired: false,
      accessToken,
      refreshToken,
      sessionId: session.id,
      user: authUser,
    };
  }

  async refresh(refreshToken: string) {
    const hash = this.hashToken(refreshToken);
    const session = await this.prisma.session.findUnique({ where: { refreshTokenHash: hash } });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token invalid or expired');
    }
    const authUser = await this.buildAuthUser(session.userId);
    const accessToken = this.jwtService.sign(
      { sub: authUser.id, sid: session.id, institutionId: authUser.institutionId },
      {
        secret: process.env.JWT_ACCESS_SECRET || 'schoolos_dev_access_secret_key_change_in_prod_9876543210',
        expiresIn: (process.env.JWT_ACCESS_TTL || '2h') as any,
      },
    );
    return { accessToken, user: authUser };
  }

  async logout(sessionId: string, user: AuthUser) {
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'AUTH_LOGOUT',
      entityType: 'Session',
      entityId: sessionId,
    });
    return { success: true };
  }

  async updateLanguage(user: AuthUser, language: 'en' | 'mr') {
    await this.prisma.user.update({
      where: { id: user.id },
      data: { preferredLanguage: language },
    });
    return { preferredLanguage: language };
  }

  async setupMfa(user: AuthUser) {
    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(user.email, process.env.MFA_ISSUER || 'SchoolOS', secret);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { mfaSecret: secret, mfaEnabled: false },
    });
    return { secret, otpauthUrl };
  }

  async enableMfa(user: AuthUser, code: string) {
    const record = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!record.mfaSecret) {
      throw new BadRequestException('Initialize MFA setup first');
    }
    const ok = authenticator.verify({ token: code, secret: record.mfaSecret });
    if (!ok) {
      throw new BadRequestException('Invalid verification code');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: true },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'AUTH_MFA_ENABLED',
      entityType: 'User',
      entityId: user.id,
    });
    return { mfaEnabled: true };
  }

  async listSessions(user: AuthUser) {
    return this.prisma.session.findMany({
      where: { userId: user.id, revokedAt: null },
      select: { id: true, userAgent: true, ipAddress: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeSession(user: AuthUser, sessionId: string) {
    await this.prisma.session.updateMany({
      where: { id: sessionId, userId: user.id },
      data: { revokedAt: new Date() },
    });
    return { revoked: true };
  }

  async changePassword(user: AuthUser, currentPassword: string, newPassword: string) {
    if (!newPassword || newPassword.length < 8) {
      throw new BadRequestException('New password must be at least 8 characters');
    }
    const record = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    const ok = await bcrypt.compare(currentPassword, record.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });
    await this.audit.log({
      institutionId: user.institutionId,
      actorId: user.id,
      action: 'AUTH_PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user.id,
    });
    return { success: true };
  }
}
