import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { paginate } from '../utils/pagination.util';
import { MailerService } from '../mailer/mailer.service';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private mailer: MailerService,
  ) {}

  async findByUuid(uuid: string) {
    return this.prisma.user.findUnique({
      where: { uuid },
      include: {
        org: { select: { id: true, slug: true, name: true, primaryColor: true, secondaryColor: true, logoUrl: true } },
        centers: {
          include: {
            center: { select: { id: true, name: true, code: true, orgId: true } },
            role: { select: { id: true, name: true, allowedPermissions: true } },
          },
        },
      },
    });
  }

  async findAll(orgId: number, page: number, size: number, skip: number) {
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where: { orgId, active: true },
        skip,
        take: size,
        include: {
          centers: {
            include: {
              center: { select: { id: true, name: true } },
              role: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.user.count({ where: { orgId, active: true } }),
    ]);
    return paginate(data, total, page, size);
  }

  async create(dto: {
    orgId: number;
    uuid: string;
    name: string;
    email: string;
    phone?: string;
    centerId: number;
    roleId: number;
  }) {
    const exists = await this.prisma.user.findUnique({ where: { uuid: dto.uuid } });
    if (exists) throw new ConflictException('User already exists');

    const user = await this.prisma.user.create({
      data: {
        orgId: dto.orgId,
        uuid: dto.uuid,
        name: dto.name,
        email: dto.email,
        phone: dto.phone,
        centers: {
          create: { centerId: dto.centerId, roleId: dto.roleId },
        },
      },
    });

    // Get org slug for welcome email
    const org = await this.prisma.organization.findUnique({ where: { id: dto.orgId } });
    if (org) {
      this.mailer.sendWelcome({
        to: dto.email,
        name: dto.name,
        orgId: dto.orgId,
        orgSlug: org.slug,
      }).catch(() => {});
    }

    return user;
  }

  async update(id: number, dto: { name?: string; phone?: string; avatarUrl?: string }) {
    return this.prisma.user.update({ where: { id }, data: dto });
  }

  async assignCenter(userId: number, centerId: number, roleId: number) {
    return this.prisma.userCenter.upsert({
      where: { userId_centerId: { userId, centerId } },
      create: { userId, centerId, roleId },
      update: { roleId },
    });
  }

  async deactivate(id: number) {
    return this.prisma.user.update({ where: { id }, data: { active: false } });
  }
}
