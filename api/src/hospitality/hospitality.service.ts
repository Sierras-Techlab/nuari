import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { ApiError } from '../common/errors.js';
import { parseIfMatch } from '../common/if-match.js';
import { Clock } from '../common/clock.js';
import type { TransactionContext } from '../common/transaction.js';
import { PrismaService } from '../database/prisma.service.js';
import { OrganizationsService, type OperationalAuditAction, type OperationalAuditField } from '../organizations/organizations.service.js';
import type { TenantContext } from '../organizations/tenant.guard.js';
import { type CreateHotelDto, type CreateRoomDto, type CreateRoomTypeDto, HotelStatusFilter, type UpdateHotelDto, type UpdateRoomDto, type UpdateRoomTypeDto } from './hospitality.dto.js';

const hotelNotFound = () => new ApiError(404, 'HOTEL_NOT_FOUND', 'No se encontró el hotel.');
const roomTypeNotFound = () => new ApiError(404, 'ROOM_TYPE_NOT_FOUND', 'No se encontró el tipo de habitación.');
const roomNotFound = () => new ApiError(404, 'ROOM_NOT_FOUND', 'No se encontró la habitación.');
const conflict = (message: string) => new ApiError(409, 'HOSPITALITY_CONFLICT', message);
const versionConflict = () => new ApiError(412, 'VERSION_CONFLICT', 'El registro cambió desde la última lectura. Recargá y conciliá los cambios.');
type HotelAggregate = Prisma.HotelGetPayload<{ include: { roomTypes: { include: { rooms: true } } } }>;

function nameKey(name: string): string { return name.trim().normalize('NFC').toLocaleLowerCase('es'); }
function validTimezone(timezone: string): boolean {
  try { new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(); return true; } catch { return false; }
}
function validRate(rate: string | null | undefined, currency: string): Prisma.Decimal | null {
  if (rate === null || rate === undefined) return null;
  if (!/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(rate)) throw new ApiError(400, 'VALIDATION_ERROR', 'La tarifa no es válida.', { baseRate: ['Ingresá un importe igual o mayor que cero, con hasta dos decimales.'] });
  if (currency === 'CLP' && rate.includes('.') && !/^\d+\.0{1,2}$/.test(rate)) throw new ApiError(400, 'VALIDATION_ERROR', 'La tarifa no es válida para la moneda de la organización.', { baseRate: ['Esta moneda no admite fracciones.'] });
  return new Prisma.Decimal(rate);
}
function uniqueConflict(error: unknown): boolean { return typeof error === 'object' && error !== null && Reflect.get(error, 'code') === 'P2002'; }
function fields(input: object, allowed: Record<string, OperationalAuditField>): OperationalAuditField[] {
  return Object.keys(input).filter(key => Object.hasOwn(allowed, key)).map(key => allowed[key]!);
}
const hotelFields: Record<string, OperationalAuditField> = { name: 'name', timezone: 'timezone', checkInTime: 'checkInTime', checkOutTime: 'checkOutTime', published: 'published' };
const typeFields: Record<string, OperationalAuditField> = { name: 'name', description: 'description', maxCapacity: 'maxCapacity', amenities: 'amenities', baseRate: 'baseRate', published: 'published' };
const roomFields: Record<string, OperationalAuditField> = { name: 'name', roomTypeId: 'roomTypeId', status: 'status', note: 'notes' };

function hotelDto(row: HotelAggregate, currency: string) {
  return {
    id: row.id, organizationId: row.organizationId, name: row.name, timezone: row.timezone,
    checkInTime: row.checkInTime, checkOutTime: row.checkOutTime, published: row.published,
    archived: row.archived, version: row.version, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
    roomTypes: row.roomTypes.map(type => ({
      id: type.id, hotelId: type.hotelId, name: type.name, description: type.description ?? '', maxCapacity: type.maxCapacity,
      amenities: type.amenities, baseRate: type.baseRate?.toString() ?? null, currency, published: type.published,
      archived: type.archived, version: type.version, createdAt: type.createdAt.toISOString(), updatedAt: type.updatedAt.toISOString(),
      rooms: type.rooms.map(room => ({
        id: room.id, hotelId: room.hotelId, roomTypeId: room.roomTypeId, name: room.name, status: room.status,
        note: room.note ?? '', archived: room.archived, version: room.version,
        createdAt: room.createdAt.toISOString(), updatedAt: room.updatedAt.toISOString(),
      })),
    })),
  };
}

@Injectable()
export class HospitalityService {
  constructor(private readonly db: PrismaService, private readonly organizations: OrganizationsService, private readonly clock: Clock) {}

  private async currency(context: TenantContext, tx: TransactionContext = this.db): Promise<string> {
    const organization = await tx.organization.findUnique({ where: { id: context.organizationId }, select: { businessType: true, currency: true } });
    if (!organization || organization.businessType !== 'HOSPITALITY') throw new ApiError(404, 'HOSPITALITY_NOT_FOUND', 'No se encontró la operación de alojamiento.');
    return organization.currency;
  }

  private async lockCurrency(context: TenantContext, tx: TransactionContext): Promise<string> {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "Organization" WHERE "id" = ${context.organizationId}::uuid FOR UPDATE`;
    if (!locked.length) throw new ApiError(404, 'ORGANIZATION_NOT_FOUND', 'No se encontró la organización.');
    return this.currency(context, tx);
  }

  private async lockHotel(context: TenantContext, hotelId: string, tx: TransactionContext) {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "Hotel" WHERE "id" = ${hotelId}::uuid AND "organizationId" = ${context.organizationId}::uuid AND NOT "archived" FOR UPDATE`;
    if (!locked.length) throw hotelNotFound();
  }

  async listHotels(context: TenantContext, status: HotelStatusFilter) {
    const currency = await this.currency(context);
    const rows = await this.db.hotel.findMany({
      where: { organizationId: context.organizationId, ...(status === HotelStatusFilter.ALL ? {} : { archived: status === HotelStatusFilter.ARCHIVED }) },
      include: { roomTypes: { where: { archived: false }, orderBy: [{ nameKey: 'asc' }, { id: 'asc' }], include: { rooms: { where: { archived: false }, orderBy: [{ nameKey: 'asc' }, { id: 'asc' }] } } } },
      orderBy: [{ archived: 'asc' }, { nameKey: 'asc' }, { id: 'asc' }],
    });
    return rows.map(row => hotelDto(row, currency));
  }

  async createHotel(context: TenantContext, input: CreateHotelDto) {
    await this.currency(context);
    if (!validTimezone(input.timezone)) throw new ApiError(400, 'VALIDATION_ERROR', 'La zona horaria no es válida.', { timezone: ['Elegí una zona IANA válida.'] });
    try {
      const now = this.clock.now();
      const row = await this.db.$transaction(async tx => {
        const hotel = await tx.hotel.create({ data: { organizationId: context.organizationId, name: input.name, nameKey: nameKey(input.name), timezone: input.timezone, checkInTime: input.checkInTime, checkOutTime: input.checkOutTime, published: input.published, archived: false, version: 1, createdAt: now, updatedAt: now } });
        await this.organizations.recordOperationalAudit(tx, { organizationId: context.organizationId, actorUserId: context.userId, action: 'HOTEL_CREATED', targetId: hotel.id, changedFields: ['name', 'timezone', 'checkInTime', 'checkOutTime', 'published'] });
        return hotel;
      });
      return hotelDto({ ...row, roomTypes: [] }, await this.currency(context));
    } catch (error) { if (uniqueConflict(error)) throw conflict('Ya existe un hotel con ese nombre en esta organización.'); throw error; }
  }

  async updateHotel(context: TenantContext, hotelId: string, input: UpdateHotelDto, ifMatch?: string) {
    const version = parseIfMatch(ifMatch);
    if (input.timezone !== undefined && !validTimezone(input.timezone)) throw new ApiError(400, 'VALIDATION_ERROR', 'La zona horaria no es válida.', { timezone: ['Elegí una zona IANA válida.'] });
    const where = { id: hotelId, organizationId: context.organizationId };
    try {
      const row = await this.db.$transaction(async tx => {
        const current = await tx.hotel.findFirst({ where });
        if (!current) throw hotelNotFound();
        if (current.version !== version) throw versionConflict();
        const data: Prisma.HotelUpdateManyMutationInput = { version: { increment: 1 }, updatedAt: this.clock.now() };
        if (input.name !== undefined) { data.name = input.name; data.nameKey = nameKey(input.name); }
        if (input.timezone !== undefined) data.timezone = input.timezone;
        if (input.checkInTime !== undefined) data.checkInTime = input.checkInTime;
        if (input.checkOutTime !== undefined) data.checkOutTime = input.checkOutTime;
        if (input.published !== undefined) data.published = input.published;
        if (input.archived !== undefined) { data.archived = input.archived; if (input.archived) data.published = false; }
        const changed = await tx.hotel.updateMany({ where: { ...where, version }, data });
        if (changed.count !== 1) throw versionConflict();
        const updated = await tx.hotel.findFirst({ where, include: { roomTypes: { where: { archived: false }, include: { rooms: { where: { archived: false } } } } } });
        if (!updated) throw hotelNotFound();
        const action: OperationalAuditAction = input.archived === true && !current.archived ? 'HOTEL_ARCHIVED' : input.archived === false && current.archived ? 'HOTEL_REACTIVATED' : 'HOTEL_UPDATED';
        await this.organizations.recordOperationalAudit(tx, { organizationId: context.organizationId, actorUserId: context.userId, action, targetId: hotelId, changedFields: fields(input, hotelFields) });
        return updated;
      });
      return hotelDto(row, await this.currency(context));
    } catch (error) { if (uniqueConflict(error)) throw conflict('Ya existe un hotel con ese nombre en esta organización.'); throw error; }
  }

  async createRoomType(context: TenantContext, hotelId: string, input: CreateRoomTypeDto) {
    try {
      return await this.db.$transaction(async tx => {
        const currency = await this.lockCurrency(context, tx);
        await this.lockHotel(context, hotelId, tx);
        const rate = validRate(input.baseRate, currency);
        const now = this.clock.now();
        const row = await tx.roomType.create({ data: { organizationId: context.organizationId, hotelId, name: input.name, nameKey: nameKey(input.name), description: input.description ?? null, maxCapacity: input.maxCapacity, amenities: [...new Set(input.amenities.map(item => item.trim()).filter(Boolean))], baseRate: rate, published: input.published, archived: false, version: 1, createdAt: now, updatedAt: now } });
        await this.organizations.recordOperationalAudit(tx, { organizationId: context.organizationId, actorUserId: context.userId, action: 'ROOM_TYPE_CREATED', targetId: row.id, changedFields: ['hotelId', 'name', 'description', 'maxCapacity', 'amenities', 'baseRate', 'published'] });
        return { id: row.id, hotelId: row.hotelId, name: row.name, description: row.description ?? '', maxCapacity: row.maxCapacity, amenities: row.amenities, baseRate: row.baseRate?.toString() ?? null, currency, published: row.published, archived: row.archived, version: row.version, rooms: [] };
      });
    } catch (error) { if (uniqueConflict(error)) throw conflict('Ya existe un tipo con ese nombre en el hotel.'); throw error; }
  }

  async updateRoomType(context: TenantContext, hotelId: string, roomTypeId: string, input: UpdateRoomTypeDto, ifMatch?: string) {
    const version = parseIfMatch(ifMatch);
    const where = { id: roomTypeId, hotelId, organizationId: context.organizationId };
    try {
      return await this.db.$transaction(async tx => {
        const currency = await this.lockCurrency(context, tx);
        await this.lockHotel(context, hotelId, tx);
        const current = await tx.roomType.findFirst({ where });
        if (!current) throw roomTypeNotFound();
        if (current.version !== version) throw versionConflict();
        if (input.archived === true && !current.archived) {
          const activeRooms = await tx.room.count({ where: { ...where, archived: false } });
          if (activeRooms) throw conflict('Archivá primero las habitaciones vinculadas a este tipo.');
        }
        const data: Prisma.RoomTypeUpdateManyMutationInput = { version: { increment: 1 }, updatedAt: this.clock.now() };
        if (input.name !== undefined) { data.name = input.name; data.nameKey = nameKey(input.name); }
        if (input.description !== undefined) data.description = input.description;
        if (input.maxCapacity !== undefined) data.maxCapacity = input.maxCapacity;
        if (input.amenities !== undefined) data.amenities = [...new Set(input.amenities.map(item => item.trim()).filter(Boolean))];
        if (input.baseRate !== undefined) data.baseRate = validRate(input.baseRate, currency);
        if (input.published !== undefined) data.published = input.published;
        if (input.archived !== undefined) { data.archived = input.archived; if (input.archived) data.published = false; }
        const changed = await tx.roomType.updateMany({ where: { ...where, version }, data });
        if (changed.count !== 1) throw versionConflict();
        const row = await tx.roomType.findFirst({ where, include: { rooms: { where: { archived: false } } } });
        if (!row) throw roomTypeNotFound();
        const action: OperationalAuditAction = input.archived === true && !current.archived ? 'ROOM_TYPE_ARCHIVED' : input.archived === false && current.archived ? 'ROOM_TYPE_REACTIVATED' : 'ROOM_TYPE_UPDATED';
        await this.organizations.recordOperationalAudit(tx, { organizationId: context.organizationId, actorUserId: context.userId, action, targetId: row.id, changedFields: fields(input, typeFields) });
        return { id: row.id, hotelId: row.hotelId, name: row.name, description: row.description ?? '', maxCapacity: row.maxCapacity, amenities: row.amenities, baseRate: row.baseRate?.toString() ?? null, currency, published: row.published, archived: row.archived, version: row.version, rooms: row.rooms.map(room => ({ id: room.id, hotelId: room.hotelId, roomTypeId: room.roomTypeId, name: room.name, status: room.status, note: room.note ?? '', archived: room.archived, version: room.version })) };
      });
    } catch (error) { if (uniqueConflict(error)) throw conflict('Ya existe un tipo con ese nombre en el hotel.'); throw error; }
  }

  async createRoom(context: TenantContext, hotelId: string, input: CreateRoomDto) {
    await this.currency(context);
    try {
      return await this.db.$transaction(async tx => {
        await this.lockHotel(context, hotelId, tx);
        const type = await tx.roomType.findFirst({ where: { id: input.roomTypeId, hotelId, organizationId: context.organizationId, archived: false } });
        if (!type) throw roomTypeNotFound();
        const now = this.clock.now();
        const row = await tx.room.create({ data: { organizationId: context.organizationId, hotelId, roomTypeId: input.roomTypeId, name: input.name, nameKey: nameKey(input.name), status: input.status, note: input.note ?? null, archived: false, version: 1, createdAt: now, updatedAt: now } });
        await this.organizations.recordOperationalAudit(tx, { organizationId: context.organizationId, actorUserId: context.userId, action: 'ROOM_CREATED', targetId: row.id, changedFields: ['hotelId', 'roomTypeId', 'name', 'status', 'notes'] });
        return { id: row.id, hotelId: row.hotelId, roomTypeId: row.roomTypeId, name: row.name, status: row.status, note: row.note ?? '', archived: row.archived, version: row.version };
      });
    } catch (error) { if (uniqueConflict(error)) throw conflict('Ya existe una habitación con ese número o nombre en el hotel.'); throw error; }
  }

  async updateRoom(context: TenantContext, hotelId: string, roomId: string, input: UpdateRoomDto, ifMatch?: string) {
    const version = parseIfMatch(ifMatch);
    await this.currency(context);
    const where = { id: roomId, hotelId, organizationId: context.organizationId };
    try {
      return await this.db.$transaction(async tx => {
        await this.lockHotel(context, hotelId, tx);
        const current = await tx.room.findFirst({ where });
        if (!current) throw roomNotFound();
        if (current.version !== version) throw versionConflict();
        if (input.roomTypeId !== undefined) {
          const roomType = await tx.roomType.findFirst({ where: { id: input.roomTypeId, hotelId, organizationId: context.organizationId, archived: false } });
          if (!roomType) throw roomTypeNotFound();
        }
        const data: Prisma.RoomUncheckedUpdateManyInput = { version: { increment: 1 }, updatedAt: this.clock.now() };
        if (input.roomTypeId !== undefined) data.roomTypeId = input.roomTypeId;
        if (input.name !== undefined) { data.name = input.name; data.nameKey = nameKey(input.name); }
        if (input.status !== undefined) data.status = input.status;
        if (input.note !== undefined) data.note = input.note;
        if (input.archived !== undefined) data.archived = input.archived;
        const changed = await tx.room.updateMany({ where: { ...where, version }, data });
        if (changed.count !== 1) throw versionConflict();
        const row = await tx.room.findFirst({ where });
        if (!row) throw roomNotFound();
        const action: OperationalAuditAction = input.archived === true && !current.archived ? 'ROOM_ARCHIVED' : input.archived === false && current.archived ? 'ROOM_REACTIVATED' : 'ROOM_UPDATED';
        await this.organizations.recordOperationalAudit(tx, { organizationId: context.organizationId, actorUserId: context.userId, action, targetId: row.id, changedFields: fields(input, roomFields) });
        return { id: row.id, hotelId: row.hotelId, roomTypeId: row.roomTypeId, name: row.name, status: row.status, note: row.note ?? '', archived: row.archived, version: row.version, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
      });
    } catch (error) { if (uniqueConflict(error)) throw conflict('Ya existe una habitación con ese número o nombre en el hotel.'); throw error; }
  }
}
