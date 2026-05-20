import { Controller, Get, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FastifyReply } from 'fastify';
import { ReportsService } from './reports.service';
import { PermissionGuard } from '../common/guards/permission.guard';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(PermissionGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  private sendCsv(res: FastifyReply, filename: string, csv: string) {
    res.header('Content-Type', 'text/csv; charset=utf-8');
    res.header('Content-Disposition', `attachment; filename="${filename}"`);
    res.send('﻿' + csv); // BOM for Excel UTF-8
  }

  @Get('inventory')
  async inventory(@Req() req: any, @Res() res: FastifyReply, @Query() query: any) {
    const centerId = Number(req.headers['x-center-id']);
    const rows = await this.service.inventoryReport(centerId, { status: query.status });
    const csv = this.service.toCsv(rows);
    const date = new Date().toISOString().split('T')[0];
    this.sendCsv(res, `inventario-${date}.csv`, csv);
  }

  @Get('movements')
  async movements(@Req() req: any, @Res() res: FastifyReply, @Query() query: any) {
    const centerId = Number(req.headers['x-center-id']);
    const rows = await this.service.movementsReport(centerId, { from: query.from, to: query.to });
    const csv = this.service.toCsv(rows);
    const date = new Date().toISOString().split('T')[0];
    this.sendCsv(res, `movimientos-${date}.csv`, csv);
  }

  @Get('maintenance')
  async maintenance(@Req() req: any, @Res() res: FastifyReply, @Query() query: any) {
    const centerId = Number(req.headers['x-center-id']);
    const rows = await this.service.maintenanceReport(centerId, { from: query.from, to: query.to });
    const csv = this.service.toCsv(rows);
    const date = new Date().toISOString().split('T')[0];
    this.sendCsv(res, `mantenimiento-${date}.csv`, csv);
  }

  @Get('licenses')
  async licenses(@Req() req: any, @Res() res: FastifyReply) {
    const centerId = Number(req.headers['x-center-id']);
    const rows = await this.service.licensesReport(centerId);
    const csv = this.service.toCsv(rows);
    const date = new Date().toISOString().split('T')[0];
    this.sendCsv(res, `licencias-${date}.csv`, csv);
  }
}
