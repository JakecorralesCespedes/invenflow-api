import {
  Controller, Get, Post, Put, Patch, Delete,
  Param, Body, Query, Req, UseGuards,
  UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import { CreateAssetDto } from './dto/create-asset.dto';
import { PermissionGuard, Permissions } from '../common/guards/permission.guard';
import { INVENTORY } from '../permissions/permissions';
import { PaginationPipe } from '../pipes/pagination.pipe';
import { AssetStatus } from '@prisma/client';

@ApiTags('Inventory')
@ApiBearerAuth()
@UseGuards(PermissionGuard)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly service: InventoryService) {}

  @Get()
  @Permissions(INVENTORY.INVENTORY_READ)
  findAll(
    @Query(new PaginationPipe()) pagination: any,
    @Query('centerId') centerId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('status') status?: AssetStatus,
    @Query('search') search?: string,
  ) {
    return this.service.findAll({
      ...pagination,
      centerId: centerId ? Number(centerId) : undefined,
      categoryId: categoryId ? Number(categoryId) : undefined,
      status,
      search,
    });
  }

  @Get('stats')
  @Permissions(INVENTORY.INVENTORY_READ)
  getStats(@Query('centerId') centerId: string) {
    return this.service.getStats(Number(centerId));
  }

  @Get('by-code/:code')
  @Permissions(INVENTORY.INVENTORY_READ)
  findByCode(@Param('code') code: string) {
    return this.service.findByCode(code);
  }

  @Get(':id')
  @Permissions(INVENTORY.INVENTORY_READ)
  findOne(@Param('id') id: string) {
    return this.service.findOne(Number(id));
  }

  @Post()
  @Permissions(INVENTORY.INVENTORY_WRITE)
  create(@Body() dto: CreateAssetDto, @Req() req: any) {
    return this.service.create(dto, req.dbUser.id);
  }

  @Put(':id')
  @Permissions(INVENTORY.INVENTORY_WRITE)
  update(@Param('id') id: string, @Body() dto: Partial<CreateAssetDto>) {
    return this.service.update(Number(id), dto);
  }

  @Patch(':id/status')
  @Permissions(INVENTORY.INVENTORY_WRITE)
  updateStatus(
    @Param('id') id: string,
    @Body('status') status: AssetStatus,
  ) {
    return this.service.updateStatus(Number(id), status);
  }

  @Delete('photos/:photoId')
  @Permissions(INVENTORY.INVENTORY_WRITE)
  deletePhoto(@Param('photoId') photoId: string) {
    return this.service.deletePhoto(Number(photoId));
  }
}
