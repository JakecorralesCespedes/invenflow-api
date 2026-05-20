import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async inventoryReport(centerId: number, filters: { status?: string }) {
    const where: any = { centerId };
    if (filters.status) where.status = filters.status;

    const assets = await this.prisma.asset.findMany({
      where,
      include: {
        category: { select: { name: true } },
        creator: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
    });

    return assets.map((a) => ({
      Código: a.code,
      Nombre: a.name,
      Categoría: a.category?.name ?? '',
      Marca: a.brand ?? '',
      Modelo: a.model ?? '',
      'Número de serie': a.serialNumber ?? '',
      Estado: a.status,
      Ubicación: a.location ?? '',
      'Valor (CRC)': a.value ?? '',
      'Fecha adquisición': a.acquiredAt ? new Date(a.acquiredAt).toLocaleDateString('es-CR') : '',
    }));
  }

  async movementsReport(centerId: number, filters: { from?: string; to?: string }) {
    const where: any = { centerId };
    if (filters.from || filters.to) {
      where.createdAt = {};
      if (filters.from) where.createdAt.gte = new Date(filters.from);
      if (filters.to) where.createdAt.lte = new Date(filters.to);
    }

    const movements = await this.prisma.movement.findMany({
      where,
      include: {
        requester: { select: { name: true } },
        items: { include: { asset: { select: { code: true, name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const rows: any[] = [];
    for (const mov of movements) {
      for (const item of mov.items) {
        rows.push({
          Fecha: new Date(mov.createdAt).toLocaleDateString('es-CR'),
          Tipo: mov.type,
          Estado: mov.status,
          'Activo (código)': item.asset?.code ?? '',
          'Activo (nombre)': item.asset?.name ?? '',
          Solicitado_por: mov.requester?.name ?? '',
          Observaciones: mov.notes ?? mov.reason ?? '',
        });
      }
    }
    return rows;
  }

  async maintenanceReport(centerId: number, filters: { from?: string; to?: string }) {
    const where: any = { centerId };
    if (filters.from || filters.to) {
      where.createdAt = {};
      if (filters.from) where.createdAt.gte = new Date(filters.from);
      if (filters.to) where.createdAt.lte = new Date(filters.to);
    }

    const tickets = await this.prisma.maintenanceTicket.findMany({
      where,
      include: {
        asset: { select: { code: true, name: true } },
        creator: { select: { name: true } },
        technician: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return tickets.map((t) => ({
      Fecha: new Date(t.createdAt).toLocaleDateString('es-CR'),
      Título: t.title,
      Activo: t.asset ? `${t.asset.code} - ${t.asset.name}` : '',
      Estado: t.status,
      Prioridad: t.priority,
      Técnico: t.technician?.name ?? '',
      Reportado_por: t.creator?.name ?? '',
      Resuelto: t.resolvedAt ? new Date(t.resolvedAt).toLocaleDateString('es-CR') : '',
    }));
  }

  async licensesReport(centerId: number) {
    const licenses = await this.prisma.license.findMany({
      where: { centerId },
      orderBy: { name: 'asc' },
    });

    return licenses.map((l) => ({
      Nombre: l.name,
      Proveedor: l.vendor ?? '',
      Tipo: l.type,
      Puestos: l.seats,
      'Clave de licencia': l.licenseKey ?? '',
      'Fecha vencimiento': l.expiresAt ? new Date(l.expiresAt).toLocaleDateString('es-CR') : 'Permanente',
      Estado: l.active ? 'Activa' : 'Inactiva',
    }));
  }

  toCsv(rows: Record<string, any>[]): string {
    if (rows.length === 0) return '';
    const headers = Object.keys(rows[0]);
    const lines = [
      headers.join(','),
      ...rows.map((row) =>
        headers.map((h) => {
          const val = String(row[h] ?? '');
          return val.includes(',') ? `"${val}"` : val;
        }).join(',')
      ),
    ];
    return lines.join('\n');
  }
}
