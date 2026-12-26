import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApiHarness, type ApiHarness } from './harness.js';
import { CsrfService } from '../src/common/csrf.js';
import { SecurityConfig } from '../src/common/security.config.js';

type TestUser = Awaited<ReturnType<ApiHarness['user']>>;

function hospitalitySession(h: ApiHarness, user: TestUser) {
  const config = h.app.get(SecurityConfig);
  const csrf = h.app.get(CsrfService).issue(user.token);
  const client = request(h.app.getHttpServer());
  const send = (method: 'get' | 'patch' | 'post', path: string, body?: unknown, etag?: string) => {
    const req = client[method](`/api/organizations/${path}`)
      .set('Cookie', `${config.sessionCookie}=${user.token}; ${config.csrfCookie}=${csrf}`);
    if (method !== 'get') req.set('Origin', config.webOrigin).set('X-CSRF-Token', csrf);
    if (etag !== undefined) req.set('If-Match', etag);
    return body === undefined ? req : req.send(body as object | string);
  };
  return { send };
}

async function createHospitalityOrganization(h: ApiHarness, owner: TestUser) {
  const result = await h.organizations.createInitial(owner.principal, randomUUID(), {
    name: 'Hotel test', slug: `hotel-${randomUUID().slice(0, 12)}`,
    businessType: 'HOSPITALITY', planCode: 'TOURISM',
  });
  h.ownedOrganizations.add(result.organization.id);
  return result.organization;
}

describe('hospitality hotel and room management against isolated PostgreSQL', () => {
  let h: ApiHarness;
  beforeAll(async () => { h = await createApiHarness(); });
  afterAll(async () => { await h?.close(); });

  it('creates tenant-scoped hotels, room types, and rooms with role and version checks', async () => {
    const owner = await h.user();
    const employee = await h.user();
    const otherOwner = await h.user();
    const organization = await createHospitalityOrganization(h, owner);
    const otherOrganization = await createHospitalityOrganization(h, otherOwner);
    await h.db.organizationMember.create({ data: { userId: employee.id, organizationId: organization.id, role: 'EMPLOYEE', status: 'ACTIVE' } });
    const ownerApi = hospitalitySession(h, owner);
    const employeeApi = hospitalitySession(h, employee);
    const root = `${organization.id}/hotels`;

    expect((await employeeApi.send('get', root)).status).toBe(403);
    const createdHotel = await ownerApi.send('post', root, {
      name: 'Hotel Centro', timezone: 'America/Argentina/Buenos_Aires', checkInTime: '15:00', checkOutTime: '10:00', published: true,
    });
    expect(createdHotel.status).toBe(201);
    expect(createdHotel.headers.etag).toBe('"1"');
    expect(createdHotel.body).toMatchObject({ name: 'Hotel Centro', published: true, version: 1, roomTypes: [] });

    const duplicate = await ownerApi.send('post', root, {
      name: 'hotel centro', timezone: 'America/Argentina/Buenos_Aires', checkInTime: '15:00', checkOutTime: '10:00',
    });
    expect(duplicate.status).toBe(409);
    expect((await ownerApi.send('post', root, {
      name: 'Hotel Invalido', timezone: 'Mars/Olympus', checkInTime: '15:00', checkOutTime: '10:00',
    })).status).toBe(400);
    expect((await ownerApi.send('patch', `${root}/${createdHotel.body.id}`, { name: 'Nuevo' })).status).toBe(400);
    expect((await ownerApi.send('patch', `${root}/${createdHotel.body.id}`, { name: 'Hotel Nuevo' }, '"1"')).status).toBe(200);
    expect((await ownerApi.send('patch', `${root}/${createdHotel.body.id}`, { name: 'Nombre obsoleto' }, '"1"')).status).toBe(412);
    expect((await hospitalitySession(h, otherOwner).send('patch', `${otherOrganization.id}/hotels/${createdHotel.body.id}`, { name: 'Robado' }, '"1"')).status).toBe(404);

    const type = await ownerApi.send('post', `${root}/${createdHotel.body.id}/room-types`, {
      name: 'Doble', maxCapacity: 2, amenities: ['Wi-Fi', 'Baño privado'], baseRate: '78000.00', published: true,
    });
    expect(type.status).toBe(201);
    expect(type.body).toMatchObject({ name: 'Doble', maxCapacity: 2, baseRate: '78000', currency: organization.currency, published: true });
    const room = await ownerApi.send('post', `${root}/${createdHotel.body.id}/rooms`, { roomTypeId: type.body.id, name: '101' });
    expect(room.status).toBe(201);
    expect(room.body).toMatchObject({ name: '101', status: 'AVAILABLE', roomTypeId: type.body.id });

    const secondHotel = await ownerApi.send('post', root, {
      name: 'Posada del Parque', timezone: 'America/Argentina/Cordoba', checkInTime: '14:00', checkOutTime: '11:00',
    });
    await expect(h.db.room.create({ data: {
      organizationId: organization.id, hotelId: secondHotel.body.id, roomTypeId: type.body.id,
      name: 'Referencia cruzada', nameKey: 'referencia cruzada',
    } })).rejects.toMatchObject({ code: 'P2003' });
    const wrongHotelType = await ownerApi.send('post', `${root}/${secondHotel.body.id}/rooms`, { roomTypeId: type.body.id, name: '101' });
    expect(wrongHotelType.status).toBe(404);
    const roomsOnType = await ownerApi.send('patch', `${root}/${createdHotel.body.id}/room-types/${type.body.id}`, { archived: true }, '"1"');
    expect(roomsOnType.status).toBe(409);
    expect((await ownerApi.send('patch', `${root}/${createdHotel.body.id}/rooms/${room.body.id}`, { archived: true }, '"1"')).status).toBe(200);
    expect((await ownerApi.send('patch', `${root}/${createdHotel.body.id}/room-types/${type.body.id}`, { archived: true }, '"1"')).status).toBe(200);
    const listed = await ownerApi.send('get', `${root}?status=all`);
    expect(listed.status).toBe(200);
    expect(listed.body).toHaveLength(2);
    expect(listed.body.find((hotel: { id: string }) => hotel.id === createdHotel.body.id).roomTypes).toEqual([]);
  });
});
