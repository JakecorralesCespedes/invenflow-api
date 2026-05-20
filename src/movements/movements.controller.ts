import { Controller, Get, Post, Patch, Param, Body, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MovementsService } from './movements.service';
import { PermissionGuard, Permissions } from '../common/guards/permission.guard';
import { MOVEMENTS } from '../permissions/permissions';
import { PaginationPipe } from '../pipes/pagination.pipe';
import { MovementStatus, MovementType } from '@prisma/client';

@ApiTags('Movements')
@ApiBearerAuth()
@UseGuards(PermissionGuard)
@Controller('movements')
export class MovementsController {
  constructor(private readonly service: MovementsService) {}

  @Get()
  @Permissions(MOVEMENTS.MOVEMENTS_READ)
  findAll(
    @Query(new PaginationPipe()) pagination: any,
    @Query('centerId') centerId?: string,
    @Query('status') status?: MovementStatus,
    @Query('type') type?: MovementType,
  ) {
    return this.service.findAll({
      ...pagination,
      centerId: centerId ? Number(centerId) : undefined,
      status,
      type,
    });
  }

  @Get(':id')
  @Permissions(MOVEMENTS.MOVEMENTS_READ)
  findOne(@Param('id') id: string) {
    return this.service.findOne(Number(id));
  }

  @Post()
  @Permissions(MOVEMENTS.MOVEMENTS_WRITE)
  create(@Body() dto: any, @Req() req: any) {
    return this.service.create(dto, req.dbUser.id);
  }

  @Patch(':id/approve')
  @Permissions(MOVEMENTS.MOVEMENTS_APPROVE)
  approve(@Param('id') id: string, @Req() req: any) {
    return this.service.approve(Number(id), req.dbUser.id);
  }

  @Patch(':id/reject')
  @Permissions(MOVEMENTS.MOVEMENTS_APPROVE)
  reject(@Param('id') id: string, @Body('reason') reason: string, @Req() req: any) {
    return this.service.reject(Number(id), req.dbUser.id, reason);
  }
}
