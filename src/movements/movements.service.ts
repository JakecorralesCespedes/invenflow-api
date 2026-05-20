import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { MovementStatus, MovementType } from '@prisma/client';
import { paginate } from '../utils/pagination.util';
import { MailerService } from '../mailer/mailer.service';

@Injectable()
export class MovementsService {
  constructor(
    private prisma: PrismaService,
    private mailer: MailerService,
  ) {}

  async findAll(filters: any) {
    const where: any = {};
    if (filters.centerId) where.centerId = filters.centerId;
    if (filters.status) where.status = filters.status;
    if (filters.type) where.type = filters.type;

    const [data, total] = await Promise.all([
      this.prisma.movement.findMany({
        where,
        skip: filters.skip,
        take: filters.size,
        include: {
          requester: { select: { id: true, name: true } },
          approver: { select: { id: true, name: true } },
          _count: { select: { items: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.movement.count({ where }),
    ]);

    return paginate(data, total, filters.page, filters.size);
  }

  async findOne(id: number) {
    const movement = await this.prisma.movement.findUnique({
      where: { id },
      include: {
        requester: { select: { id: true, name: true, email: true } },
        approver: { select: { id: true, name: true } },
        center: true,
        items: {
          include: {
            asset: {
              include: { photos: { where: { isPrimary: true }, take: 1 } },
            },
          },
        },
      },
    });
    if (!movement) throw new NotFoundException('Movement not found');
    return movement;
  }

  async create(dto: { centerId: number; type: MovementType; reason?: string; notes?: string; assetIds: number[] }, userId: number) {
    return this.prisma.movement.create({
      data: {
        centerId: dto.centerId,
        type: dto.type,
        reason: dto.reason,
        notes: dto.notes,
        requestedBy: userId,
        items: {
          create: dto.assetIds.map((assetId) => ({ assetId })),
        },
      },
      include: { items: true },
    });
  }

  async approve(id: number, userId: number) {
    const movement = await this.findOne(id);
    if (movement.status !== MovementStatus.PENDING) {
      throw new BadRequestException('Movement is not pending');
    }
    const updated = await this.prisma.movement.update({
      where: { id },
      data: { status: MovementStatus.APPROVED, approvedBy: userId, approvedAt: new Date() },
    });

    // Notify asset owners
    this.notifyMovementOwners(movement).catch(() => {});

    return updated;
  }

  private async notifyMovementOwners(movement: Awaited<ReturnType<typeof this.findOne>>) {
    const center = movement.center;
    const orgId = center.orgId;
    const moverName = movement.requester.name;

    for (const item of movement.items) {
      const asset = item.asset;
      // Find asset creator/responsible
      const creator = await this.prisma.user.findUnique({
        where: { id: asset.createdBy },
        select: { email: true, name: true },
      });
      if (!creator?.email) continue;

      this.mailer.sendMovementNotification({
        to: creator.email,
        ownerName: creator.name,
        assetName: asset.name,
        assetCode: asset.code,
        movedBy: moverName,
        fromCenter: center.name,
        location: asset.location ?? undefined,
        orgId,
      }).catch(() => {});
    }
  }

  async reject(id: number, userId: number, reason: string) {
    const movement = await this.findOne(id);
    if (movement.status !== MovementStatus.PENDING) {
      throw new BadRequestException('Movement is not pending');
    }
    return this.prisma.movement.update({
      where: { id },
      data: {
        status: MovementStatus.REJECTED,
        approvedBy: userId,
        rejectionReason: reason,
      },
    });
  }

  async getPendingCount(centerId: number) {
    return this.prisma.movement.count({
      where: { centerId, status: MovementStatus.PENDING },
    });
  }
}
