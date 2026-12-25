import { Injectable, Logger } from '@nestjs/common';
import { createHmac, randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import { BookingDto } from '../common/dto/booking.dto';

export type WebhookEvent =
  | 'booking.created'
  | 'booking.cancelled'
  // Отдельное событие для SMS-уведомления ученика об отмене занятия администратором (force)
  | 'booking.cancelled_by_admin';

export interface WebhookPayload {
  event: WebhookEvent;
  deliveryId: string;
  bookingId: number;
  admin: {
    id: number;
    adminName: string;
    businessName: string | null;
    slug: string;
  };
  client: {
    id: number;
    firstName: string;
    lastName: string;
    phone: string;
  };
  date: string;
  startTime: string;
  endTime: string;
  format: 'individual' | 'group';
  status: 'confirmed' | 'cancelled';
  createdAt: string;
  cancelledAt: string | null;
}

const RETRY_DELAYS_MS = [0, 150, 400];

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(private readonly db: DatabaseService) {}

  /** Никогда не бросает исключение: ошибка внешней системы не откатывает бронь. */
  async deliver(event: WebhookEvent, booking: BookingDto): Promise<void> {
    const url = process.env.WEBHOOK_URL || 'http://localhost:4000/webhook';
    const secret = process.env.WEBHOOK_SECRET || 'dev-webhook-secret-change-me';
    const payload: WebhookPayload = {
      event,
      deliveryId: randomUUID(),
      bookingId: booking.id,
      admin: {
        id: booking.adminProfileId,
        adminName: booking.adminName,
        businessName: booking.businessName,
        slug: booking.slug,
      },
      client: {
        id: booking.clientId,
        firstName: booking.clientFirstName,
        lastName: booking.clientLastName,
        phone: booking.clientPhone,
      },
      date: booking.date,
      startTime: booking.startTime,
      endTime: booking.endTime,
      format: booking.format,
      status: booking.status,
      createdAt: booking.createdAt,
      cancelledAt: booking.cancelledAt,
    };

    const body = JSON.stringify(payload);
    const signature = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
    const deliveryId = this.db.db
      .prepare(
        `INSERT INTO webhook_deliveries (booking_id, event, payload, status, attempts, created_at)
         VALUES (?, ?, ?, 'pending', 0, ?)`,
      )
      .run(booking.id, event, body, new Date().toISOString());

    let lastError = '';
    let sent = false;
    let attempts = 0;
    for (let attempt = 0; attempt < RETRY_DELAYS_MS.length; attempt++) {
      attempts = attempt + 1;
      if (RETRY_DELAYS_MS[attempt] > 0) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
      }
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Event': event,
            'X-Delivery-Id': payload.deliveryId,
            'X-Signature': signature,
          },
          body,
          signal: AbortSignal.timeout(1500),
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        sent = true;
        break;
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
      }
    }

    this.db.db
      .prepare(
        'UPDATE webhook_deliveries SET status = ?, attempts = ?, last_error = ? WHERE id = ?',
      )
      .run(sent ? 'sent' : 'failed', attempts, sent ? null : lastError, Number(deliveryId.lastInsertRowid));

    if (!sent) {
      this.logger.warn(`Webhook ${event} для брони #${booking.id} не доставлен: ${lastError}`);
    }
  }
}
