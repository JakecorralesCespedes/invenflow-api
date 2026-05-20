import { Controller, Get, Post, Put, Param, Body, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { LicensesService } from './licenses.service';
import { PermissionGuard, Permissions } from '../common/guards/permission.guard';
import { LICENSES } from '../permissions/permissions';
import { PaginationPipe } from '../pipes/pagination.pipe';
import { LicenseType } from '@prisma/client';

@ApiTags('Licenses')
@ApiBearerAuth()
@UseGuards(PermissionGuard)
@Controller('licenses')
export class LicensesController {
  constructor(private readonly service: LicensesService) {}

  @Get()
  @Permissions(LICENSES.LICENSES_READ)
  findAll(
    @Query(new PaginationPipe()) pagination: any,
    @Query('centerId') centerId?: string,
    @Query('type') type?: LicenseType,
    @Query('search') search?: string,
    @Query('expiringSoon') expiringSoon?: string,
  ) {
    return this.service.findAll({
      ...pagination,
      centerId: centerId ? Number(centerId) : undefined,
      type,
      search,
      expiringSoon: expiringSoon === 'true',
    });
  }

  @Get(':id')
  @Permissions(LICENSES.LICENSES_READ)
  findOne(@Param('id') id: string) {
    return this.service.findOne(Number(id));
  }

  @Post()
  @Permissions(LICENSES.LICENSES_WRITE)
  create(@Body() dto: any, @Req() req: any) {
    return this.service.create(dto, req.dbUser.id);
  }

  @Put(':id')
  @Permissions(LICENSES.LICENSES_WRITE)
  update(@Param('id') id: string, @Body() dto: any) {
    return this.service.update(Number(id), dto);
  }

  @Post(':id/renew')
  @Permissions(LICENSES.LICENSES_WRITE)
  renew(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    return this.service.renew(Number(id), dto, req.dbUser.id);
  }
}
