import 'reflect-metadata';
import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/app.factory';

process.env.DB_PATH = join(tmpdir(), `booking-e2e-${randomUUID()}.sqlite`);
process.env.WEBHOOK_SECRET = 'test-secret';
process.env.SWAGGER_ENABLED = 'true';

interface ReceivedWebhook {
  event: string;
  signature?: string;
  payload: Record<string, any>;
}

const day = (date: string, startTime: string, endTime: string) => ({ date, startTime, endTime });

describe('Онлайн-запись (e2e)', () => {
  let app: INestApplication;
  let webhookServer: Server;
  const received: ReceivedWebhook[] = [];

  const nextWorkday = (from: Date, offset = 0): string => {
    const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
    let added = 0;
    while (added <= offset) {
      d.setUTCDate(d.getUTCDate() + 1);
      const wd = d.getUTCDay();
      if (wd !== 0 && wd !== 6) added++;
    }
    return d.toISOString().slice(0, 10);
  };
  const nextWeekend = (from: Date): string => {
    const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
    do {
      d.setUTCDate(d.getUTCDate() + 1);
    } while (d.getUTCDay() !== 6);
    return d.toISOString().slice(0, 10);
  };

  const authClient = async (phone: string, firstName: string, lastName: string): Promise<string> => {
    const code = await request(app.getHttpServer())
      .post('/api/auth/request-code')
      .send({ phone })
      .expect(201);
    expect(code.body.devCode).toBe('0000');
    const verified = await request(app.getHttpServer())
      .post('/api/auth/verify-code')
      .send({ phone, code: '0000', firstName, lastName })
      .expect(201);
    return verified.body.accessToken;
  };

  beforeAll(async () => {
    webhookServer = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        received.push({
          event: String(req.headers['x-event']),
          signature: String(req.headers['x-signature']),
          payload: JSON.parse(body),
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{"ok":true}');
      });
    });
    await new Promise<void>((resolve) => webhookServer.listen(0, '127.0.0.1', resolve));
    const port = (webhookServer.address() as AddressInfo).port;
    process.env.WEBHOOK_URL = `http://127.0.0.1:${port}/webhook`;

    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await new Promise<void>((resolve) => webhookServer?.close(() => resolve()));
  });

  it('генерирует Swagger-документацию из контроллеров', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    expect(res.body.paths['/api/admin/register']).toBeDefined();
    expect(res.body.paths['/api/bookings']).toBeDefined();
    expect(res.body.components.schemas.UpdateScheduleDto).toBeDefined();
    expect(res.body.components.schemas.ScheduleDayDto).toBeDefined();
    expect(res.body.components.securitySchemes.jwt).toBeDefined();
  });

  it('отдаёт статику Quasar и SPA-fallback, не перехватывая /api', async () => {
    const index = join(__dirname, '..', '..', 'frontend', 'dist', 'index.html');
    if (!existsSync(index)) return; // фронт не собран — проверка статики пропускается
    const html = await request(app.getHttpServer()).get('/').expect(200);
    expect(html.headers['content-type']).toContain('text/html');
    expect(html.text).toContain('<div id="app">');

    const spa = await request(app.getHttpServer()).get('/book/any-slug').expect(200);
    expect(spa.text).toContain('<div id="app">');

    const api404 = await request(app.getHttpServer()).get('/api/not-found').expect(404);
    expect(api404.text).not.toContain('<div id="app">');

    await request(app.getHttpServer()).get('/assets/missing.js').expect(404);
  });

  it('полный сценарий: регистрация → расписание по датам → запись → отмена → webhook', async () => {
    const date = nextWorkday(new Date(), 1);
    const date2 = nextWorkday(new Date(), 2);
    const weekend = nextWeekend(new Date());

    // 1. Регистрация администратора
    const reg = await request(app.getHttpServer())
      .post('/api/admin/register')
      .send({
        firstName: 'Иван',
        lastName: 'Петров',
        phone: '+7 (999) 111-11-11',
        businessName: 'Салон красоты',
      })
      .expect(201);
    const adminToken = reg.body.accessToken as string;
    const slug = reg.body.slug as string;
    expect(reg.body.calendarUrl).toContain(`/book/${slug}`);

    const me = await request(app.getHttpServer())
      .get('/api/admin/me')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(me.body.schedule).toMatchObject({
      format: 'individual',
      maxParticipants: 1,
      slotDurationMinutes: 60,
      days: [],
    });

    // 2. Валидация расписания
    await request(app.getHttpServer())
      .put('/api/admin/schedule')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ format: 'group', days: [day(date, '09:00', '18:00')] })
      .expect(400);

    await request(app.getHttpServer())
      .put('/api/admin/schedule')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        format: 'individual',
        days: [day(date, '09:00', '18:00'), day(date, '10:00', '15:00')],
      })
      .expect(400);

    await request(app.getHttpServer())
      .put('/api/admin/schedule')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ format: 'individual', days: [day(date, '18:00', '09:00')] })
      .expect(400);

    // 3. Разные часы на разные календарные даты + выходной по отсутствию даты
    const updated = await request(app.getHttpServer())
      .put('/api/admin/schedule')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        format: 'individual',
        days: [day(date2, '10:00', '15:00'), day(date, '09:00', '18:00')],
      })
      .expect(200);
    expect(updated.body.days).toEqual([
      day(date, '09:00', '18:00'),
      day(date2, '10:00', '15:00'),
    ]);

    const pub = await request(app.getHttpServer()).get(`/api/public/${slug}`).expect(200);
    expect(pub.body.businessName).toBe('Салон красоты');
    expect(pub.body.schedule.days).toHaveLength(2);

    const slots = await request(app.getHttpServer())
      .get(`/api/public/${slug}/slots`)
      .query({ date })
      .expect(200);
    expect(slots.body.days[0].workingDay).toBe(true);
    expect(slots.body.days[0].slots).toHaveLength(9); // 09:00..17:00
    expect(slots.body.days[0].slots[0]).toEqual({
      start: '09:00',
      end: '10:00',
      capacity: 1,
      booked: 0,
      available: 1,
    });

    const otherDaySlots = await request(app.getHttpServer())
      .get(`/api/public/${slug}/slots`)
      .query({ date: date2 })
      .expect(200);
    expect(otherDaySlots.body.days[0].slots.map((s: any) => s.start)).toEqual([
      '10:00',
      '11:00',
      '12:00',
      '13:00',
      '14:00',
    ]);

    const dayOff = await request(app.getHttpServer())
      .get(`/api/public/${slug}/slots`)
      .query({ date: weekend })
      .expect(200);
    expect(dayOff.body.days[0]).toEqual({ date: weekend, workingDay: false, slots: [] });

    // 4. Подтверждение телефона клиента по 0000
    await request(app.getHttpServer())
      .post('/api/auth/verify-code')
      .send({ phone: '+79992223344', code: '1234' })
      .expect(400);
    const clientToken = await authClient('+7 (999) 222-33-44', 'Мария', 'Сидорова');
    const otherClientToken = await authClient('+79993334455', 'Ольга', 'Иванова');

    // Время вне рабочего окна конкретной даты запрещено
    await request(app.getHttpServer())
      .post('/api/bookings')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        slug,
        date: date2,
        startTime: '09:00',
        firstName: 'Мария',
        lastName: 'Сидорова',
        phone: '+79992223344',
      })
      .expect(400);

    // 5. Запись + webhook
    const bookingPayload = {
      slug,
      date,
      startTime: '10:00',
      firstName: 'Мария',
      lastName: 'Сидорова',
      phone: '+79992223344',
    };
    const created = await request(app.getHttpServer())
      .post('/api/bookings')
      .set('Authorization', `Bearer ${clientToken}`)
      .send(bookingPayload)
      .expect(201);
    expect(created.body).toMatchObject({
      date,
      startTime: '10:00',
      endTime: '11:00',
      status: 'confirmed',
      format: 'individual',
      adminName: 'Иван Петров',
    });

    const createdWebhook = received.find((r) => r.event === 'booking.created');
    expect(createdWebhook).toBeDefined();
    expect(createdWebhook!.payload.client.phone).toBe('79992223344');
    expect(createdWebhook!.signature).toMatch(/^sha256=[a-f0-9]{64}$/);

    // 6. Защита от перебронирования в индивидуальном формате
    await request(app.getHttpServer())
      .post('/api/bookings')
      .set('Authorization', `Bearer ${otherClientToken}`)
      .send({ ...bookingPayload, phone: '+79993334455', firstName: 'Ольга', lastName: 'Иванова' })
      .expect(409);

    const afterBook = await request(app.getHttpServer())
      .get(`/api/public/${slug}/slots`)
      .query({ date })
      .expect(200);
    expect(afterBook.body.days[0].slots[1]).toMatchObject({ start: '10:00', booked: 1, available: 0 });

    // 7. Нельзя отменить чужую запись; своя отмена освобождает слот
    await request(app.getHttpServer())
      .delete(`/api/bookings/${created.body.id}`)
      .set('Authorization', `Bearer ${otherClientToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/api/bookings/${created.body.id}`)
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(200);
    expect(received.some((r) => r.event === 'booking.cancelled')).toBe(true);

    const afterCancel = await request(app.getHttpServer())
      .get(`/api/public/${slug}/slots`)
      .query({ date })
      .expect(200);
    expect(afterCancel.body.days[0].slots[1]).toMatchObject({ booked: 0, available: 1 });

    const clientBookings = await request(app.getHttpServer())
      .get('/api/client/bookings')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(200);
    expect(clientBookings.body).toHaveLength(1);
    expect(clientBookings.body[0].status).toBe('cancelled');

    // 8. Групповой формат: 2 участника OK, 3-й получает 409
    await request(app.getHttpServer())
      .put('/api/admin/schedule')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        format: 'group',
        maxParticipants: 2,
        days: [day(date, '09:00', '18:00'), day(date2, '10:00', '15:00')],
      })
      .expect(200);

    const thirdClientToken = await authClient('+79994445566', 'Елена', 'Петрова');
    const groupBooking = (token: string, phone: string, firstName: string) =>
      request(app.getHttpServer())
        .post('/api/bookings')
        .set('Authorization', `Bearer ${token}`)
        .send({ slug, date, startTime: '12:00', firstName, lastName: 'Тест', phone });

    await groupBooking(clientToken, '+79992223344', 'Мария').expect(201);
    await groupBooking(otherClientToken, '+79993334455', 'Ольга').expect(201);
    await groupBooking(thirdClientToken, '+79994445566', 'Елена').expect(409);

    const groupSlots = await request(app.getHttpServer())
      .get(`/api/public/${slug}/slots`)
      .query({ date })
      .expect(200);
    expect(groupSlots.body.days[0].slots[3]).toMatchObject({
      start: '12:00',
      capacity: 2,
      booked: 2,
      available: 0,
    });
  });

  it('параллельные запросы на последнее место: ровно один успешен', async () => {
    const date = nextWorkday(new Date(), 0);
    const reg = await request(app.getHttpServer())
      .post('/api/admin/register')
      .send({ firstName: 'Пётр', lastName: 'Смирнов', phone: '+79995556677' })
      .expect(201);
    const adminToken = reg.body.accessToken as string;
    const slug = reg.body.slug as string;

    await request(app.getHttpServer())
      .put('/api/admin/schedule')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ format: 'individual', days: [day(date, '09:00', '10:00')] })
      .expect(200);

    const t1 = await authClient('+79996667788', 'Анна', 'А');
    const t2 = await authClient('+79997778899', 'Борис', 'Б');
    const send = (token: string, phone: string, name: string) =>
      request(app.getHttpServer())
        .post('/api/bookings')
        .set('Authorization', `Bearer ${token}`)
        .send({ slug, date, startTime: '09:00', firstName: name, lastName: 'Тест', phone });

    const results = await Promise.all([send(t1, '+79996667788', 'Анна'), send(t2, '+79997778899', 'Борис')]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('клиент видит записи к разным администраторам; guards работают', async () => {
    const date = nextWorkday(new Date(), 3);
    const clientToken = await authClient('+79998889900', 'Ирина', 'К');

    const first = await request(app.getHttpServer())
      .post('/api/admin/register')
      .send({ firstName: 'А', lastName: 'Б', phone: '+79990001122' })
      .expect(201);
    const second = await request(app.getHttpServer())
      .post('/api/admin/register')
      .send({ firstName: 'В', lastName: 'Г', phone: '+79990002233' })
      .expect(201);

    for (const [i, reg] of [first, second].entries()) {
      await request(app.getHttpServer())
        .put('/api/admin/schedule')
        .set('Authorization', `Bearer ${reg.body.accessToken}`)
        .send({ format: 'individual', days: [day(date, '09:00', '18:00')] })
        .expect(200);
      await request(app.getHttpServer())
        .post('/api/bookings')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          slug: reg.body.slug,
          date,
          startTime: i === 0 ? '14:00' : '15:00',
          firstName: 'Ирина',
          lastName: 'К',
          phone: '+79998889900',
        })
        .expect(201);
    }

    const list = await request(app.getHttpServer())
      .get('/api/client/bookings')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(200);
    expect(list.body.filter((b: any) => b.status === 'confirmed' && b.date === date)).toHaveLength(2);
    expect(new Set(list.body.map((b: any) => b.slug)).size).toBe(2);

    await request(app.getHttpServer()).get('/api/client/bookings').expect(401);
    await request(app.getHttpServer())
      .get('/api/admin/me')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(403);
  });

  it('защищает удаление занятий с записями и по force шлёт отдельный webhook ученику', async () => {
    const date = nextWorkday(new Date(), 4);
    const reg = await request(app.getHttpServer())
      .post('/api/admin/register')
      .send({ firstName: 'А', lastName: 'Б', phone: '+79991002030' })
      .expect(201);
    const adminToken = reg.body.accessToken as string;
    const slug = reg.body.slug as string;

    await request(app.getHttpServer())
      .put('/api/admin/schedule')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ format: 'individual', days: [day(date, '09:00', '15:00')] })
      .expect(200);

    const clientToken = await authClient('+79993004050', 'Иван', 'Ученик');
    const booking = await request(app.getHttpServer())
      .post('/api/bookings')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ slug, date, startTime: '11:00', firstName: 'Иван', lastName: 'Ученик', phone: '+79993004050' })
      .expect(201);

    const webhooksBefore = received.length;

    // Без force удаление запрещено
    const blocked = await request(app.getHttpServer())
      .put('/api/admin/schedule')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ format: 'individual', days: [] })
      .expect(409);
    expect(blocked.body.message).toContain('записаны ученики');
    expect(blocked.body.affectedBookings).toEqual([
      expect.objectContaining({ id: booking.body.id, date, startTime: '11:00', clientPhone: '79993004050' }),
    ]);
    expect(received.length).toBe(webhooksBefore);

    // С force записи отменяются и уходят отдельные события для SMS
    await request(app.getHttpServer())
      .put('/api/admin/schedule')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ format: 'individual', days: [], force: true })
      .expect(200);

    const clientBookings = await request(app.getHttpServer())
      .get('/api/client/bookings')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(200);
    expect(clientBookings.body.find((b: any) => b.id === booking.body.id).status).toBe('cancelled');

    const smsEvents = received.slice(webhooksBefore).filter((r) => r.event === 'booking.cancelled_by_admin');
    expect(smsEvents).toHaveLength(1);
    expect(smsEvents[0].payload).toMatchObject({
      bookingId: booking.body.id,
      date,
      startTime: '11:00',
      client: { phone: '79993004050', firstName: 'Иван' },
      status: 'cancelled',
    });
  });

  it('список пользователей и удаление работают без авторизации', async () => {
    const date = nextWorkday(new Date(), 3);
    const reg = await request(app.getHttpServer())
      .post('/api/admin/register')
      .send({ firstName: 'Админ', lastName: 'Тест', phone: '+79991212121' })
      .expect(201);
    const adminToken = reg.body.accessToken as string;
    const slug = reg.body.slug as string;
    await request(app.getHttpServer())
      .put('/api/admin/schedule')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ format: 'individual', days: [day(date, '10:00', '14:00')] })
      .expect(200);

    const clientToken = await authClient('+79991313131', 'Клиент', 'Тест');
    await request(app.getHttpServer())
      .post('/api/bookings')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ slug, date, startTime: '10:00', firstName: 'Клиент', lastName: 'Тест', phone: '+79991313131' })
      .expect(201);

    const list = await request(app.getHttpServer()).get('/api/users').expect(200);
    const client = list.body.find((u: any) => u.phone === '79991313131');
    const admin = list.body.find((u: any) => u.phone === '79991212121');
    expect(client).toMatchObject({ firstName: 'Клиент', isAdmin: false });
    expect(admin).toMatchObject({ firstName: 'Админ', isAdmin: true });

    await request(app.getHttpServer()).delete(`/api/users/${client.id}`).expect(200);
    await request(app.getHttpServer()).get('/api/client/bookings').set('Authorization', `Bearer ${clientToken}`).expect(401);
    await request(app.getHttpServer()).get('/api/users').expect(200).expect((res) => {
      expect(res.body.some((u: any) => u.id === client.id)).toBe(false);
    });

    await request(app.getHttpServer()).delete(`/api/users/${admin.id}`).expect(200);
    await request(app.getHttpServer()).get(`/api/public/${slug}`).expect(404);
    await request(app.getHttpServer()).delete('/api/users/999999').expect(404);
  });
});
