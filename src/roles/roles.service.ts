import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { paginate } from '../utils/pagination.util';
import { ALL_PERMISSIONS_LIST, PERMISSION_LABELS } from '../permissions/permissions';

@Injectable()
export class RolesService {
  constructor(private prisma: PrismaService) {}

  async findAll(orgId: number, page: number, size: number, skip: number) {
    const [data, total] = await Promise.all([
      this.prisma.role.findMany({
        where: { orgId },
        skip,
        take: size,
        include: { _count: { select: { userCenters: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.role.count({ where: { orgId } }),
    ]);
    return paginate(data, total, page, size);
  }

  async findOne(id: number) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }

  async create(orgId: number, dto: { name: string; allowedPermissions: string[] }) {
    return this.prisma.role.create({ data: { orgId, ...dto } });
  }

  async update(id: number, dto: { name?: string; allowedPermissions?: string[] }) {
    await this.findOne(id);
    return this.prisma.role.update({ where: { id }, data: dto });
  }

  async delete(id: number) {
    await this.findOne(id);
    return this.prisma.role.delete({ where: { id } });
  }

  getAvailablePermissions() {
    return ALL_PERMISSIONS_LIST.map((key) => ({
      key,
      label: PERMISSION_LABELS[key] ?? key,
    }));
  }
}
