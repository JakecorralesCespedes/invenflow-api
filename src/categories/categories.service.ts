import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  async findAll(orgId: number) {
    return this.prisma.category.findMany({
      where: { orgId },
      include: {
        _count: { select: { assets: true } },
        children: {
          include: { _count: { select: { assets: true } } },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async create(orgId: number, data: { name: string; parentId?: number }) {
    const code = data.name.toLowerCase().replace(/\s+/g, '-').slice(0, 20);
    const existing = await this.prisma.category.findFirst({ where: { orgId, code } });
    const finalCode = existing ? `${code}-${Date.now()}` : code;

    return this.prisma.category.create({
      data: { orgId, name: data.name, code: finalCode, parentId: data.parentId },
    });
  }

  async update(id: number, data: { name?: string; parentId?: number }) {
    const cat = await this.prisma.category.findUnique({ where: { id } });
    if (!cat) throw new NotFoundException('Category not found');
    return this.prisma.category.update({ where: { id }, data });
  }

  async remove(id: number) {
    const cat = await this.prisma.category.findUnique({ where: { id } });
    if (!cat) throw new NotFoundException('Category not found');
    return this.prisma.category.delete({ where: { id } });
  }
}
