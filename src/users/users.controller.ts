import { Controller, Get, Post, Put, Patch, Param, Body, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { PermissionGuard, Permissions } from '../common/guards/permission.guard';
import { USERS } from '../permissions/permissions';
import { PaginationPipe } from '../pipes/pagination.pipe';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(PermissionGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly service: UsersService) {}

  @Get('me')
  getMe(@Req() req: any) {
    const firebaseUser = req.raw?.firebaseUser ?? req.firebaseUser;
    return this.service.findByUuid(firebaseUser.uid);
  }

  @Get()
  @Permissions(USERS.USERS_READ)
  findAll(
    @Query(new PaginationPipe()) pagination: any,
    @Query('orgId') orgId: string,
  ) {
    return this.service.findAll(Number(orgId), pagination.page, pagination.size, pagination.skip);
  }

  @Post()
  @Permissions(USERS.USERS_WRITE)
  create(@Body() dto: any) {
    return this.service.create(dto);
  }

  @Put(':id')
  @Permissions(USERS.USERS_WRITE)
  update(@Param('id') id: string, @Body() dto: any) {
    return this.service.update(Number(id), dto);
  }

  @Post(':id/centers')
  @Permissions(USERS.USERS_WRITE)
  assignCenter(@Param('id') id: string, @Body() dto: { centerId: number; roleId: number }) {
    return this.service.assignCenter(Number(id), dto.centerId, dto.roleId);
  }

  @Patch(':id/deactivate')
  @Permissions(USERS.USERS_DELETE)
  deactivate(@Param('id') id: string) {
    return this.service.deactivate(Number(id));
  }
}
