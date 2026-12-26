import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min, ValidateIf } from 'class-validator';
import { RoomOperationalStatus } from '../generated/prisma/client.js';

function trimmed(value: unknown): unknown { return typeof value === 'string' ? value.trim() : value; }
function optionalText(value: unknown): unknown { return typeof value === 'string' ? value.trim() || null : value; }

export enum HotelStatusFilter { ACTIVE = 'active', ARCHIVED = 'archived', ALL = 'all' }

export class HotelListQueryDto {
  @IsOptional() @IsEnum(HotelStatusFilter)
  status: HotelStatusFilter = HotelStatusFilter.ACTIVE;
}

export class CreateHotelDto {
  @Transform(({ value }: { value: unknown }) => trimmed(value))
  @IsString() @Length(1, 100)
  name!: string;

  @Transform(({ value }: { value: unknown }) => trimmed(value))
  @IsString() @Length(1, 100)
  timezone!: string;

  @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  checkInTime!: string;

  @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  checkOutTime!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  published = false;
}

export class UpdateHotelDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => trimmed(value))
  @IsString() @Length(1, 100)
  name?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => trimmed(value))
  @IsString() @Length(1, 100)
  timezone?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  checkInTime?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  checkOutTime?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  published?: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  archived?: boolean;
}

export class CreateRoomTypeDto {
  @Transform(({ value }: { value: unknown }) => trimmed(value))
  @IsString() @Length(1, 100)
  name!: string;

  @Transform(({ value }: { value: unknown }) => optionalText(value))
  @IsOptional() @IsString() @Length(1, 1000)
  description?: string | null;

  @IsInt() @Min(1) @Max(30)
  maxCapacity!: number;

  @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @Length(1, 40, { each: true })
  amenities: string[] = [];

  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString() @Matches(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/)
  baseRate?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  published = false;
}

export class UpdateRoomTypeDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => trimmed(value))
  @IsString() @Length(1, 100)
  name?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => optionalText(value))
  @IsOptional() @IsString() @Length(1, 1000)
  description?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt() @Min(1) @Max(30)
  maxCapacity?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @Length(1, 40, { each: true })
  amenities?: string[];

  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString() @Matches(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/)
  baseRate?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  published?: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  archived?: boolean;
}

export class CreateRoomDto {
  @IsUUID()
  roomTypeId!: string;

  @Transform(({ value }: { value: unknown }) => trimmed(value))
  @IsString() @Length(1, 50)
  name!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(RoomOperationalStatus)
  status: RoomOperationalStatus = RoomOperationalStatus.AVAILABLE;

  @Transform(({ value }: { value: unknown }) => optionalText(value))
  @IsOptional() @IsString() @Length(1, 1000)
  note?: string | null;
}

export class UpdateRoomDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsUUID()
  roomTypeId?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => trimmed(value))
  @IsString() @Length(1, 50)
  name?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(RoomOperationalStatus)
  status?: RoomOperationalStatus;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => optionalText(value))
  @IsOptional() @IsString() @Length(1, 1000)
  note?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  archived?: boolean;
}
