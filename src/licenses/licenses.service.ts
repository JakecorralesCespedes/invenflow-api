import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { LicenseType } from '@prisma/client';
import { paginate } from '../utils/pagination.util';

export interface LicenseFilters {
  centerId?: number;
  type?: LicenseType;
  search?: string;
  expiringSoon?: boolean;
  page: number;
  size: number;
  skip: number;
}

@Injectable()
export class LicensesService {
  constructor(private prisma: PrismaService) {}

  async findAll(filters: LicenseFilters) {
    const where: any = { active: true };
    if (filters.centerId) where.centerId = filters.centerId;
    if (filters.type) where.type = filters.type;
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { vendor: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    if (filters.expiringSoon) {
      const in30Days = new Date();
      in30Days.setDate(in30Days.getDate() + 30);
      where.expiresAt = { lte: in30Days, gte: new Date() };
    }

    const [data, total] = await Promise.all([
      this.prisma.license.findMany({
        where,
        skip: filters.skip,
        take: filters.size,
        include: {
          center: { select: { id: true, name: true } },
          _count: { select: { renewals: true } },
        },
        orderBy: { expiresAt: 'asc' },
      }),
      this.prisma.license.count({ where }),
    ]);

    return paginate(data, total, filters.page, filters.size);
  }

  async findOne(id: number) {
    const license = await this.prisma.license.findUnique({
      where: { id },
      include: {
        center: true,
        renewals: { orderBy: { renewedAt: 'desc' } },
        creator: { select: { id: true, name: true } },
      },
    });
    if (!license) throw new NotFoundException('License not found');
    return license;
  }

  async create(dto: any, userId: number) {
    return this.prisma.license.create({
      data: {
        ...dto,
        createdBy: userId,
        purchasedAt: dto.purchasedAt ? new Date(dto.purchasedAt) : undefined,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      },
    });
  }

  async update(id: number, dto: any) {
    await this.findOne(id);
    return this.prisma.license.update({
      where: { id },
      data: {
        ...dto,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      },
    });
  }

  async renew(id: number, dto: { expiresAt: string; cost?: number; notes?: string }, userId: number) {
    await this.findOne(id);
    const now = new Date();
    await this.prisma.license.update({
      where: { id },
      data: { expiresAt: new Date(dto.expiresAt) },
    });
    return this.prisma.licenseRenewal.create({
      data: {
        licenseId: id,
        renewedAt: now,
        expiresAt: new Date(dto.expiresAt),
        cost: dto.cost,
        notes: dto.notes,
        createdBy: userId,
      },
    });
  }

  async getExpiringCount(centerId: number) {
    const in30Days = new Date();
    in30Days.setDate(in30Days.getDate() + 30);
    return this.prisma.license.count({
      where: { centerId, active: true, expiresAt: { lte: in30Days, gte: new Date() } },
    });
  }
}
