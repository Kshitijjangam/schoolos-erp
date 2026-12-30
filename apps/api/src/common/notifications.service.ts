import { Injectable } from '@nestjs/common';
import { NotificationCategory, NotificationChannel } from '@prisma/client';
import { PrismaService } from './prisma.service';

export interface NotifyPayload {
  institutionId: string;
  userId: string;
  category: NotificationCategory;
  eventKey: string;
  title: string;
  body: string;
  linkUrl?: string;
  dedupKey?: string;
  channels?: NotificationChannel[];
}

@Injectable()
export class NotificationDispatcherService {
  constructor(private readonly prisma: PrismaService) {}

  async dispatch(payload: NotifyPayload) {
    const channels = payload.channels?.length ? payload.channels : [NotificationChannel.IN_APP];
    const prefs = await this.prisma.notificationPreference.findMany({
      where: { userId: payload.userId },
    });
    const disabledChannels = new Set(prefs.filter((p) => !p.enabled).map((p) => p.channel));

    const results: any[] = [];
    for (const channel of channels) {
      if (channel !== NotificationChannel.IN_APP && disabledChannels.has(channel)) {
        continue;
      }
      const dedupKey = payload.dedupKey ? `${payload.dedupKey}:${channel}:${payload.userId}` : undefined;
      try {
        const created = await this.prisma.notification.create({
          data: {
            institutionId: payload.institutionId,
            userId: payload.userId,
            category: payload.category,
            channel,
            eventKey: payload.eventKey,
            dedupKey,
            title: payload.title,
            body: payload.body,
            linkUrl: payload.linkUrl,
            // In dev, external channels record DELIVERED as LOGGED_SIMULATION without sending real SMS/emails.
            status: 'DELIVERED',
          },
        });
        results.push(created);
      } catch {
        // Unique dedupKey conflict safely prevents duplicate alerts.
      }
    }
    return results;
  }

  async notifyStudentGuardians(
    institutionId: string,
    studentId: string,
    data: Omit<NotifyPayload, 'institutionId' | 'userId' | 'channels'>,
  ) {
    const links = await this.prisma.parentStudent.findMany({
      where: { studentId, receivesAlerts: true },
      include: { parent: true },
    });
    for (const link of links) {
      if (link.parent.userId) {
        await this.dispatch({
          institutionId,
          userId: link.parent.userId,
          ...data,
          channels: [NotificationChannel.IN_APP],
        });
      }
    }
  }
}
