import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { NotificationCategory, NotificationChannel } from '@prisma/client';
import { AuthUser, PERMISSIONS } from '@schoolos/types';
import { CurrentUser, RequirePermissions } from '../../common/decorators';
import { NotificationDispatcherService } from '../../common/notifications.service';
import { PrismaService } from '../../common/prisma.service';
import { RelationshipService } from '../../common/relationship.service';

@ApiTags('Communication, PTM & Notifications')
@ApiBearerAuth()
@Controller('comms')
export class CommsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rel: RelationshipService,
    private readonly notifications: NotificationDispatcherService,
  ) {}

  // Announcements & Circulars
  @Get('announcements')
  async listAnnouncements(@CurrentUser() user: AuthUser) {
    const items = await this.prisma.announcement.findMany({
      where: { institutionId: user.institutionId },
      orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
      take: 50,
    });
    if (this.rel.isPrivilegedStaff(user)) return items;
    return items.filter((a) => {
      const roles = Array.isArray(a.targetRoles) ? (a.targetRoles as string[]) : [];
      return roles.length === 0 || roles.some((r) => user.roles.includes(r as any));
    });
  }

  @Post('announcements')
  @RequirePermissions(PERMISSIONS.ANNOUNCEMENTS_PUBLISH)
  async publishAnnouncement(@CurrentUser() user: AuthUser, @Body() body: any) {
    const ann = await this.prisma.announcement.create({
      data: {
        institutionId: user.institutionId,
        title: body.title,
        titleMr: body.titleMr || null,
        body: body.body,
        bodyMr: body.bodyMr || null,
        category: body.category || 'CIRCULAR',
        targetRoles: body.targetRoles || ['PARENT', 'STUDENT', 'TEACHER'],
        isPinned: Boolean(body.isPinned),
        publishedById: user.id,
      },
    });
    // Broadcast in-app notifications to matching users in the institution
    const users = await this.prisma.user.findMany({
      where: { institutionId: user.institutionId, isActive: true, deletedAt: null },
      include: { roles: { include: { role: true } } },
    });
    const targetSet = new Set<string>(Array.isArray(ann.targetRoles) ? (ann.targetRoles as string[]) : []);
    for (const u of users) {
      if (u.id === user.id) continue;
      if (targetSet.size === 0 || u.roles.some((r) => targetSet.has(r.role.code))) {
        await this.notifications.dispatch({
          institutionId: user.institutionId,
          userId: u.id,
          category: ann.category === 'EMERGENCY' ? NotificationCategory.ALERT : NotificationCategory.INFO,
          eventKey: 'ANNOUNCEMENT_PUBLISHED',
          dedupKey: `ann:${ann.id}`,
          title: ann.title,
          body: ann.body.slice(0, 140),
          linkUrl: '/dashboard',
          channels: [NotificationChannel.IN_APP],
        });
      }
    }
    return ann;
  }

  // Threaded Messaging
  @Get('conversations')
  async listConversations(@CurrentUser() user: AuthUser) {
    return this.prisma.conversation.findMany({
      where: {
        institutionId: user.institutionId,
        participants: { some: { userId: user.id } },
      },
      include: {
        student: { select: { id: true, fullName: true, admissionNo: true } },
        messages: {
          include: { sender: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: 'asc' },
        },
        participants: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  @Post('conversations')
  async createConversation(@CurrentUser() user: AuthUser, @Body() body: any) {
    if (body.studentId) {
      await this.rel.assertCanAccessStudent(user, body.studentId);
    }
    const participantIds = new Set<string>([user.id, ...(body.participantIds || [])]);
    const conv = await this.prisma.conversation.create({
      data: {
        institutionId: user.institutionId,
        studentId: body.studentId || null,
        subject: body.subject,
        channelType: body.channelType || 'PARENT_TEACHER',
        participants: { create: Array.from(participantIds).map((uid) => ({ userId: uid })) },
        messages: body.initialMessage
          ? { create: { senderId: user.id, body: body.initialMessage } }
          : undefined,
      },
      include: { messages: { include: { sender: { select: { id: true, fullName: true } } } } },
    });
    return conv;
  }

  @Post('conversations/:id/messages')
  async sendMessage(@CurrentUser() user: AuthUser, @Param('id') conversationId: string, @Body() body: any) {
    const msg = await this.prisma.message.create({
      data: { conversationId, senderId: user.id, body: body.body },
      include: { sender: { select: { id: true, fullName: true } } },
    });
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
    const participants = await this.prisma.conversationParticipant.findMany({
      where: { conversationId, userId: { not: user.id } },
    });
    for (const p of participants) {
      await this.notifications.dispatch({
        institutionId: user.institutionId,
        userId: p.userId,
        category: NotificationCategory.INFO,
        eventKey: 'MESSAGE_RECEIVED',
        title: `New message from ${user.fullName}`,
        body: body.body.slice(0, 120),
        linkUrl: '/messages',
      });
    }
    return msg;
  }

  @Get('contacts')
  async listMessagingContacts(@CurrentUser() user: AuthUser) {
    const teachers = await this.prisma.teacher.findMany({
      where: { institutionId: user.institutionId, userId: { not: null } },
      select: { id: true, userId: true, fullName: true, department: true },
    });
    const principals = await this.prisma.user.findMany({
      where: {
        institutionId: user.institutionId,
        roles: { some: { role: { code: { in: ['PRINCIPAL', 'ADMIN'] } } } },
      },
      select: { id: true, fullName: true, email: true },
    });
    return { teachers, leadership: principals };
  }

  // PTM Scheduling
  @Get('ptm-slots')
  async listPtmSlots(@CurrentUser() user: AuthUser) {
    return this.prisma.ptmSlot.findMany({
      where: { institutionId: user.institutionId },
      include: {
        teacher: { select: { id: true, fullName: true, department: true } },
        bookings: {
          include: {
            parent: { select: { id: true, fullName: true } },
            student: { select: { id: true, fullName: true } },
          },
        },
      },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    });
  }

  @Post('ptm-slots/:slotId/book')
  async bookPtm(@CurrentUser() user: AuthUser, @Param('slotId') slotId: string, @Body() body: any) {
    const parentId = user.parentId || body.parentId;
    await this.rel.assertCanAccessStudent(user, body.studentId);
    return this.prisma.ptmBooking.create({
      data: { slotId, parentId, studentId: body.studentId, agenda: body.agenda || null },
    });
  }

  // Notifications Center
  @Get('notifications')
  async listNotifications(@CurrentUser() user: AuthUser, @Query('unreadOnly') unreadOnly?: string) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: {
          userId: user.id,
          ...(unreadOnly === 'true' ? { readAt: null } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 60,
      }),
      this.prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return { items, unreadCount };
  }

  @Patch('notifications/:id/read')
  async markRead(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId: user.id },
      data: { readAt: new Date(), status: 'READ' },
    });
    return { read: true };
  }

  @Post('notifications/read-all')
  async markAllRead(@CurrentUser() user: AuthUser) {
    await this.prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date(), status: 'READ' },
    });
    return { success: true };
  }
}
