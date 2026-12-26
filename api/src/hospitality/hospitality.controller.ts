import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { ApiError } from '../common/errors.js';
import { BusinessAccessGuard, PermissionGuard, RequirePermission, TenantGuard, tenantContext, type TenantRequest } from '../organizations/tenant.guard.js';
import { CreateHotelDto, CreateRoomDto, CreateRoomTypeDto, HotelListQueryDto, UpdateHotelDto, UpdateRoomDto, UpdateRoomTypeDto } from './hospitality.dto.js';
import { HospitalityService } from './hospitality.service.js';

function setEtag(response: Response, version: number) { response.setHeader('ETag', `"${version}"`); }

@Controller('organizations/:id/hotels')
@UseGuards(TenantGuard, PermissionGuard, BusinessAccessGuard)
export class HospitalityController {
  constructor(private readonly hospitality: HospitalityService) {}

  @Get()
  @RequirePermission('hospitality:read')
  list(@Query() query: HotelListQueryDto, @Req() request: TenantRequest) {
    return this.hospitality.listHotels(tenantContext(request.tenant!), query.status);
  }

  @Post()
  @RequirePermission('hospitality:manage')
  async createHotel(@Body() input: CreateHotelDto, @Req() request: TenantRequest, @Res({ passthrough: true }) response: Response) {
    const result = await this.hospitality.createHotel(tenantContext(request.tenant!), input);
    setEtag(response, result.version);
    response.status(201);
    return result;
  }

  @Patch(':hotelId')
  @RequirePermission('hospitality:manage')
  async updateHotel(@Param('hotelId', ParseUUIDPipe) hotelId: string, @Body() input: UpdateHotelDto, @Headers('if-match') ifMatch: string | undefined, @Req() request: TenantRequest, @Res({ passthrough: true }) response: Response) {
    if (!Object.keys(input).length) throw new ApiError(400, 'VALIDATION_ERROR', 'Indicá al menos un campo para modificar.');
    const result = await this.hospitality.updateHotel(tenantContext(request.tenant!), hotelId, input, ifMatch);
    setEtag(response, result.version);
    return result;
  }

  @Post(':hotelId/room-types')
  @RequirePermission('hospitality:manage')
  async createRoomType(@Param('hotelId', ParseUUIDPipe) hotelId: string, @Body() input: CreateRoomTypeDto, @Req() request: TenantRequest, @Res({ passthrough: true }) response: Response) {
    const result = await this.hospitality.createRoomType(tenantContext(request.tenant!), hotelId, input);
    setEtag(response, result.version);
    response.status(201);
    return result;
  }

  @Patch(':hotelId/room-types/:roomTypeId')
  @RequirePermission('hospitality:manage')
  async updateRoomType(@Param('hotelId', ParseUUIDPipe) hotelId: string, @Param('roomTypeId', ParseUUIDPipe) roomTypeId: string, @Body() input: UpdateRoomTypeDto, @Headers('if-match') ifMatch: string | undefined, @Req() request: TenantRequest, @Res({ passthrough: true }) response: Response) {
    if (!Object.keys(input).length) throw new ApiError(400, 'VALIDATION_ERROR', 'Indicá al menos un campo para modificar.');
    const result = await this.hospitality.updateRoomType(tenantContext(request.tenant!), hotelId, roomTypeId, input, ifMatch);
    setEtag(response, result.version);
    return result;
  }

  @Post(':hotelId/rooms')
  @RequirePermission('hospitality:manage')
  async createRoom(@Param('hotelId', ParseUUIDPipe) hotelId: string, @Body() input: CreateRoomDto, @Req() request: TenantRequest, @Res({ passthrough: true }) response: Response) {
    const result = await this.hospitality.createRoom(tenantContext(request.tenant!), hotelId, input);
    setEtag(response, result.version);
    response.status(201);
    return result;
  }

  @Patch(':hotelId/rooms/:roomId')
  @RequirePermission('hospitality:manage')
  async updateRoom(@Param('hotelId', ParseUUIDPipe) hotelId: string, @Param('roomId', ParseUUIDPipe) roomId: string, @Body() input: UpdateRoomDto, @Headers('if-match') ifMatch: string | undefined, @Req() request: TenantRequest, @Res({ passthrough: true }) response: Response) {
    if (!Object.keys(input).length) throw new ApiError(400, 'VALIDATION_ERROR', 'Indicá al menos un campo para modificar.');
    const result = await this.hospitality.updateRoom(tenantContext(request.tenant!), hotelId, roomId, input, ifMatch);
    setEtag(response, result.version);
    return result;
  }
}
