import { Controller, Get, Post, Put, Patch, Delete, Param, Body, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ProductionCentersService } from './production-centers.service';
import { PermissionGuard } from '../common/guards/permission.guard';

@ApiTags('Production Centers')
@ApiBearerAuth()
@UseGuards(PermissionGuard)
@Controller('production-centers')
export class ProductionCentersController {
  constructor(private readonly service: ProductionCentersService) {}

  @Get()
  findAll(@Req() req: any) {
    return this.service.findByOrg(req.dbUser.orgId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(Number(id));
  }

  @Post()
  create(
    @Body() body: { name: string; location?: string; description?: string },
    @Req() req: any,
  ) {
    return this.service.create(req.dbUser.orgId, body);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() body: { name?: string; location?: string; description?: string },
  ) {
    return this.service.update(Number(id), body);
  }

  @Get(':id/users')
  getUsers(@Param('id') id: string) {
    return this.service.getUsers(Number(id));
  }

  @Post(':id/users')
  addUser(
    @Param('id') id: string,
    @Body() body: { email: string; name?: string; roleId?: string | number },
  ) {
    const roleId = body.roleId ? Number(body.roleId) : undefined;
    return this.service.addUser(Number(id), { ...body, roleId });
  }

  @Patch(':id/users/:userId')
  updateUserRole(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Body('roleId') roleId: number,
  ) {
    return this.service.updateUserRole(Number(id), Number(userId), roleId);
  }

  @Delete(':id/users/:userId')
  removeUser(@Param('id') id: string, @Param('userId') userId: string) {
    return this.service.removeUser(Number(id), Number(userId));
  }
}
