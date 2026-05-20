import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { MaintenanceStatus, MaintenancePriority } from '@prisma/client';

@Injectable()
export class MaintenanceService {
  constructor(private prisma: PrismaService) {}

  async findAll(centerId: number) {
    return this.prisma.maintenanceTicket.findMany({
      where: { centerId },
      include: {
        asset: { select: { id: true, name: true, code: true } },
        creator: { select: { id: true, name: true } },
        technician: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: number) {
    const ticket = await this.prisma.maintenanceTicket.findUnique({
      where: { id },
      include: {
        asset: true,
        creator: { select: { id: true, name: true } },
        technician: { select: { id: true, name: true } },
      },
    });
    if (!ticket) throw new NotFoundException('Maintenance ticket not found');
    return ticket;
  }

  async create(data: {
    assetId: number;
    centerId: number;
    title: string;
    description?: string;
    priority?: MaintenancePriority;
    userId: number;
  }) {
    return this.prisma.maintenanceTicket.create({
      data: {
        assetId: data.assetId,
        centerId: data.centerId,
        title: data.title,
        description: data.description,
        priority: data.priority ?? 'MEDIUM',
        createdBy: data.userId,
        status: 'OPEN',
      },
      include: {
        asset: { select: { id: true, name: true, code: true } },
        creator: { select: { id: true, name: true } },
      },
    });
  }

  async update(id: number, data: {
    title?: string;
    description?: string;
    status?: MaintenanceStatus;
    priority?: MaintenancePriority;
    assignedTo?: number;
    notes?: string;
  }) {
    await this.findOne(id);
    const resolvedAt = data.status === 'RESOLVED' || data.status === 'CLOSED'
      ? new Date()
      : undefined;

    return this.prisma.maintenanceTicket.update({
      where: { id },
      data: { ...data, ...(resolvedAt && { resolvedAt }) },
      include: {
        asset: { select: { id: true, name: true, code: true } },
        creator: { select: { id: true, name: true } },
      },
    });
  }

  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.maintenanceTicket.delete({ where: { id } });
  }
}
