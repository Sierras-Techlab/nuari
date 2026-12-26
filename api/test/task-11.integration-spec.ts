import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApiHarness, MutableClock, type ApiHarness } from './harness.js';
import { CsrfService } from '../src/common/csrf.js';
import { SecurityConfig } from '../src/common/security.config.js';

type User = Awaited<ReturnType<ApiHarness['user']>>;
function client(h: ApiHarness, user: User) {
  const config = h.app.get(SecurityConfig);
  const csrf = h.app.get(CsrfService).issue(user.token);
  const cookie = `${config.sessionCookie}=${user.token}; ${config.csrfCookie}=${csrf}`;
  return (method: 'get' | 'post' | 'put' | 'patch', path: string, body?: object, version?: number, key?: string) => {
    const req = request(h.app.getHttpServer())[method](`/api/organizations/${path}`).set('Cookie', cookie);
    if (method !== 'get') req.set('Origin', config.webOrigin).set('X-CSRF-Token', csrf);
    if (version !== undefined) req.set('If-Match', `"${version}"`);
    if (key) req.set('Idempotency-Key', key);
    return body ? req.send(body) : req;
  };
}

describe('TASK-11 con PostgreSQL aislado', () => {
  let h: ApiHarness;
  beforeAll(async () => { h = await createApiHarness({ clock: new MutableClock(new Date('2027-05-14T00:00:00Z')) }); });
  afterAll(async () => { await h?.close(); });

  it('configura, reserva y publica los tres modos mediante HTTP y conserva el historial', async () => {
    const owner = await h.user();
    const admin = await h.user();
    const employee = await h.user();
    const other = await h.user();
    async function organization(user: User) {
      const created = await h.organizations.createInitial(user.principal, randomUUID(), {
        name: 'Negocio sintético', slug: `task11-${randomUUID().slice(0, 12)}`, businessType: 'SERVICES', planCode: 'BASIC',
      });
      h.ownedOrganizations.add(created.organization.id);
      return created.organization;
    }
    const org = await organization(owner);
    await organization(other);
    await h.db.organizationMember.create({ data: { userId: admin.id, organizationId: org.id, role: 'ADMIN', status: 'ACTIVE' } });
    await h.db.organizationMember.create({ data: { userId: employee.id, organizationId: org.id, role: 'EMPLOYEE', status: 'ACTIVE' } });
    const api = client(h, owner);
    const administrator = client(h, admin);
    const worker = client(h, employee);
    const outsider = client(h, other);
    const base = org.id;
    const settingsPath = `${base}/scheduling/settings`;
    const calendarsPath = `${base}/scheduling/calendars`;
    const settings = await api('get', settingsPath);
    expect((await worker('patch', settingsPath, { publicBookingEnabled: true }, settings.body.version)).status).toBe(403);
    expect((await outsider('patch', settingsPath, { publicBookingEnabled: true }, settings.body.version)).status).toBe(404);
    expect((await api('patch', settingsPath, { publicBookingEnabled: true }, settings.body.version)).status).toBe(409);
    const calendars = await api('get', calendarsPath);
    const business = calendars.body.find((item: { kind: string }) => item.kind === 'BUSINESS');
    expect(business.weeklyWindows).toEqual([]);
    const weeklyPath = `${calendarsPath}/${business.id}/weekly-windows`;
    const windows = { windows: [{ weekday: 5, startMinute: 540, endMinute: 1140 }] };
    expect((await worker('put', weeklyPath, windows, business.version)).status).toBe(403);
    expect((await outsider('put', weeklyPath, windows, business.version)).status).toBe(404);
    expect((await administrator('put', weeklyPath, windows, business.version)).status).toBe(200);
    expect((await api('put', weeklyPath, windows, business.version)).status).toBe(412);

    const customer = await api('post', `${base}/customers`, { name: 'Cliente sintético' });
    const staff = await api('post', `${base}/staff`, { name: 'Profesional sintético' });
    expect(customer.status).toBe(201);
    expect(staff.status).toBe(201);
    const calendar = await api('post', calendarsPath, { kind: 'STAFF', staffMemberId: staff.body.id });
    expect(calendar.status).toBe(201);
    expect((await api('put', `${calendarsPath}/${calendar.body.id}/weekly-windows`, windows, calendar.body.version)).status).toBe(200);

    const services: Array<{ id: string; version: number; mode: string }> = [];
    for (const mode of ['NO_ASSIGNMENT', 'CUSTOMER_CHOICE', 'AUTO_ASSIGN'] as const) {
      const created = await api('post', `${base}/services`, { name: mode, durationMinutes: 30, staffSelectionMode: mode });
      expect(created.status).toBe(201);
      expect(created.body.publicBookable).toBe(false);
      let version = created.body.version as number;
      const path = `${base}/services/${created.body.id}`;
      if (mode !== 'NO_ASSIGNMENT') {
        expect((await api('patch', path, { publicBookable: true }, version)).status).toBe(409);
        const config = h.app.get(SecurityConfig);
        const csrf = h.app.get(CsrfService).issue(owner.token);
        const assigned = await request(h.app.getHttpServer()).put(`/api/organizations/${path}/staff/${staff.body.id}`)
          .set('Cookie', `${config.sessionCookie}=${owner.token}; ${config.csrfCookie}=${csrf}`)
          .set('Origin', config.webOrigin).set('X-CSRF-Token', csrf).set('If-Match', `"${version}"`).send({});
        expect(assigned.status).toBe(200);
        version = assigned.body.serviceVersion;
      }
      expect((await worker('patch', path, { publicBookable: true }, version)).status).toBe(403);
      expect((await outsider('patch', path, { publicBookable: true }, version)).status).toBe(404);
      const published = await administrator('patch', path, { publicBookable: true }, version);
      expect(published.status, JSON.stringify(published.body)).toBe(200);
      expect(published.body.publicBookable).toBe(true);
      expect((await api('patch', path, { name: `${mode} editado` }, version)).status).toBe(412);
      const edited = await api('patch', path, { name: `${mode} editado` }, published.body.version);
      expect(edited.body.publicBookable).toBe(true);
      services.push({ id: created.body.id, version: edited.body.version, mode });
    }
    const privateService = await api('post', `${base}/services`, { name: 'Privado', durationMinutes: 30, staffSelectionMode: 'NO_ASSIGNMENT' });
    const enabled = await administrator('patch', settingsPath, { publicBookingEnabled: true }, settings.body.version);
    expect(enabled.status, JSON.stringify(enabled.body)).toBe(200);
    expect((await administrator('patch', settingsPath, { publicBookingEnabled: false }, settings.body.version)).status).toBe(412);
    const publicPath = `/api/public/booking/${org.slug}`;
    const catalog = await request(h.app.getHttpServer()).get(`${publicPath}/catalog`);
    expect(catalog.status).toBe(200);
    expect(catalog.body.services.map((item: { id: string }) => item.id).sort()).toEqual(services.map(item => item.id).sort());
    expect(catalog.body.services.some((item: { id: string }) => item.id === privateService.body.id)).toBe(false);

    const config = h.app.get(SecurityConfig);
    const csrf = h.app.get(CsrfService).issue();
    const publicPost = (path: string) => request(h.app.getHttpServer()).post(`${publicPath}${path}`)
      .set('Cookie', `${config.csrfCookie}=${csrf}`).set('Origin', config.webOrigin).set('X-CSRF-Token', csrf);
    for (const [index, service] of services.entries()) {
      const assignment = service.mode === 'NO_ASSIGNMENT' ? { kind: 'NONE' }
        : service.mode === 'CUSTOMER_CHOICE' ? { kind: 'SPECIFIC', staffMemberId: staff.body.id } : { kind: 'ANY' };
      const created = await publicPost('/appointments').set('Idempotency-Key', randomUUID()).send({
        serviceId: service.id, startAt: `2027-05-14T${16 + index}:00:00-03:00`, assignment,
        customer: { name: `Visitante ${index}`, email: `visitor-${index}@example.test` },
      });
      expect(created.status, JSON.stringify(created.body)).toBe(201);
      if (index === 0) {
        const disabled = await administrator('patch', settingsPath, { publicBookingEnabled: false }, enabled.body.version);
        expect(disabled.status).toBe(200);
        expect((await request(h.app.getHttpServer()).get(`${publicPath}/catalog`)).status).toBe(404);
        const managed = await publicPost('/manage/resolve').send({ token: created.body.managementToken });
        expect(managed.body).toMatchObject({ id: created.body.id, actions: { canCancel: true, canReschedule: false } });
        expect((await administrator('patch', settingsPath, { publicBookingEnabled: true }, disabled.body.version)).status).toBe(200);
      }
      const unpublished = await api('patch', `${base}/services/${service.id}`, { publicBookable: false }, service.version);
      expect(unpublished.status).toBe(200);
      const resolved = await publicPost('/manage/resolve').send({ token: created.body.managementToken });
      expect(resolved.body).toMatchObject({ id: created.body.id, actions: { canCancel: true, canReschedule: false } });
      const cancelled = await publicPost(`/manage/${created.body.id}/cancel`).set('If-Match', '"1"')
        .send({ token: created.body.managementToken, reasonCode: 'CUSTOMER_REQUEST' });
      expect(cancelled.status).toBe(201);
    }
    expect((await request(h.app.getHttpServer()).get(`${publicPath}/catalog`)).body.services).toEqual([]);

    const body = { customerId: customer.body.id, serviceId: services[0]!.id, startAt: '2027-05-14T15:00:00-03:00', assignment: { kind: 'NONE' } };
    const key = randomUUID();
    const first = await api('post', `${base}/appointments`, body, undefined, key);
    const replay = await api('post', `${base}/appointments`, body, undefined, key);
    expect(first.status).toBe(201); expect(replay.body.id).toBe(first.body.id);
    expect(await h.db.appointment.count({ where: { organizationId: base, id: first.body.id } })).toBe(1);
    expect(await h.db.appointmentEvent.count({ where: { organizationId: base, appointmentId: first.body.id, action: 'CREATED' } })).toBe(1);
    const conflict = await api('put', weeklyPath, { windows: [] }, business.version + 1);
    expect(conflict.status).toBe(409);
    expect(conflict.body.code).toBe('SCHEDULE_HAS_BOOKINGS');
  });
});
