import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { CreateAssetDto } from './dto/create-asset.dto';
import { AssetStatus } from '@prisma/client';
import { paginate } from '../utils/pagination.util';
import { v4 as uuidv4 } from 'uuid';

export interface AssetFilters {
  centerId?: number;
  categoryId?: number;
  status?: AssetStatus;
  search?: string;
  page: number;
  size: number;
  skip: number;
}

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService) {}

  private async generateCode(centerId: number): Promise<string> {
    const center = await this.prisma.productionCenter.findUnique({
      where: { id: centerId },
      include: { org: true },
    });

    const orgCode = center.org.slug.toUpperCase().slice(0, 3);
    const centerCode = center.code.toUpperCase().slice(0, 3);

    const count = await this.prisma.asset.count({ where: { centerId } });
    const seq = String(count + 1).padStart(5, '0');

    return `${orgCode}-${centerCode}-${seq}`;
  }

  async findAll(filters: AssetFilters) {
    const where: any = {};
    if (filters.centerId) where.centerId = filters.centerId;
    if (filters.categoryId) where.categoryId = filters.categoryId;
    if (filters.status) where.status = filters.status;
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { code: { contains: filters.search, mode: 'insensitive' } },
        { serialNumber: { contains: filters.search, mode: 'insensitive' } },
        { brand: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.asset.findMany({
        where,
        skip: filters.skip,
        take: filters.size,
        include: {
          category: { select: { id: true, name: true } },
          center: { select: { id: true, name: true, code: true } },
          photos: { where: { isPrimary: true }, take: 1 },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.asset.count({ where }),
    ]);

    return paginate(data, total, filters.page, filters.size);
  }

  async findOne(id: number) {
    const asset = await this.prisma.asset.findUnique({
      where: { id },
      include: {
        category: true,
        center: { include: { org: true } },
        photos: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
        creator: { select: { id: true, name: true, email: true } },
        movementItems: {
          include: { movement: { include: { requester: { select: { name: true } } } } },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        tickets: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });
    if (!asset) throw new NotFoundException('Asset not found');
    return asset;
  }

  async findByCode(code: string) {
    const asset = await this.prisma.asset.findUnique({
      where: { code },
      include: {
        category: true,
        center: { include: { org: true } },
        photos: { where: { isPrimary: true }, take: 1 },
      },
    });
    if (!asset) throw new NotFoundException(`Asset with code ${code} not found`);
    return asset;
  }

  async create(dto: CreateAssetDto, userId: number) {
    const code = await this.generateCode(dto.centerId);

    return this.prisma.asset.create({
      data: {
        ...dto,
        code,
        createdBy: userId,
        acquiredAt: dto.acquiredAt ? new Date(dto.acquiredAt) : undefined,
        warrantyUntil: dto.warrantyUntil ? new Date(dto.warrantyUntil) : undefined,
      },
      include: { category: true, center: true },
    });
  }

  async update(id: number, dto: Partial<CreateAssetDto>) {
    await this.findOne(id);
    return this.prisma.asset.update({
      where: { id },
      data: {
        ...dto,
        acquiredAt: dto.acquiredAt ? new Date(dto.acquiredAt) : undefined,
        warrantyUntil: dto.warrantyUntil ? new Date(dto.warrantyUntil) : undefined,
      },
    });
  }

  async updateStatus(id: number, status: AssetStatus) {
    await this.findOne(id);
    return this.prisma.asset.update({ where: { id }, data: { status } });
  }

  async addPhoto(assetId: number, url: string, filename: string, isPrimary = false) {
    if (isPrimary) {
      await this.prisma.assetPhoto.updateMany({
        where: { assetId },
        data: { isPrimary: false },
      });
    }
    return this.prisma.assetPhoto.create({
      data: { assetId, url, filename, isPrimary },
    });
  }

  async deletePhoto(photoId: number) {
    return this.prisma.assetPhoto.delete({ where: { id: photoId } });
  }

  async getStats(centerId: number) {
    const [total, active, inUse, maintenance, retired] = await Promise.all([
      this.prisma.asset.count({ where: { centerId } }),
      this.prisma.asset.count({ where: { centerId, status: 'ACTIVE' } }),
      this.prisma.asset.count({ where: { centerId, status: 'IN_USE' } }),
      this.prisma.asset.count({ where: { centerId, status: 'MAINTENANCE' } }),
      this.prisma.asset.count({ where: { centerId, status: 'RETIRED' } }),
    ]);
    return { total, active, inUse, maintenance, retired };
  }
}
