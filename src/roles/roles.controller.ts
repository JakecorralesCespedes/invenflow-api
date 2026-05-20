import { Controller, Get, Post, Put, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RolesService } from './roles.service';
import { PermissionGuard, Permissions } from '../common/guards/permission.guard';
import { ROLES } from '../permissions/permissions';
import { PaginationPipe } from '../pipes/pagination.pipe';

@ApiTags('Roles')
@ApiBearerAuth()
@UseGuards(PermissionGuard)
@Controller('roles')
export class RolesController {
  constructor(private readonly service: RolesService) {}

  @Get('permissions')
  getPermissions() {
    return this.service.getAvailablePermissions();
  }

  @Get()
  @Permissions(ROLES.ROLES_READ)
  findAll(
    @Query(new PaginationPipe()) pagination: any,
    @Query('orgId') orgId: string,
  ) {
    return this.service.findAll(Number(orgId), pagination.page, pagination.size, pagination.skip);
  }

  @Get(':id')
  @Permissions(ROLES.ROLES_READ)
  findOne(@Param('id') id: string) {
    return this.service.findOne(Number(id));
  }

  @Post()
  @Permissions(ROLES.ROLES_WRITE)
  create(@Query('orgId') orgId: string, @Body() dto: any) {
    return this.service.create(Number(orgId), dto);
  }

  @Put(':id')
  @Permissions(ROLES.ROLES_WRITE)
  update(@Param('id') id: string, @Body() dto: any) {
    return this.service.update(Number(id), dto);
  }

  @Delete(':id')
  @Permissions(ROLES.ROLES_DELETE)
  delete(@Param('id') id: string) {
    return this.service.delete(Number(id));
  }
}
