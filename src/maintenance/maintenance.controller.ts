import { Controller, Get, Post, Patch, Delete, Param, Body, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MaintenanceService } from './maintenance.service';
import { PermissionGuard } from '../common/guards/permission.guard';

@ApiTags('Maintenance')
@ApiBearerAuth()
@UseGuards(PermissionGuard)
@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly service: MaintenanceService) {}

  @Get()
  findAll(@Req() req: any) {
    const centerId = Number(req.headers['x-center-id']);
    return this.service.findAll(centerId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(Number(id));
  }

  @Post()
  create(@Body() body: any, @Req() req: any) {
    const centerId = Number(req.headers['x-center-id']);
    return this.service.create({
      assetId: Number(body.assetId),
      centerId,
      title: body.title,
      description: body.description,
      priority: body.priority,
      userId: req.dbUser.id,
    });
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: any) {
    return this.service.update(Number(id), body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(Number(id));
  }
}
