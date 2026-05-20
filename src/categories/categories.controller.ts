import { Controller, Get, Post, Put, Delete, Param, Body, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CategoriesService } from './categories.service';
import { PermissionGuard } from '../common/guards/permission.guard';

@ApiTags('Categories')
@ApiBearerAuth()
@UseGuards(PermissionGuard)
@Controller('categories')
export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  @Get()
  findAll(@Req() req: any) {
    return this.service.findAll(req.dbUser.orgId);
  }

  @Post()
  create(@Body() body: { name: string; parentId?: number }, @Req() req: any) {
    return this.service.create(req.dbUser.orgId, body);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: { name?: string; parentId?: number }) {
    return this.service.update(Number(id), body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(Number(id));
  }
}
