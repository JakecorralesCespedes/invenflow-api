import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { PartialType } from '@nestjs/mapped-types';
import { UploadsService } from '../uploads/uploads.service';

class UpdateOrganizationDto extends PartialType(CreateOrganizationDto) {}

@Injectable()
export class OrganizationsService {
  constructor(
    private prisma: PrismaService,
    private uploads: UploadsService,
  ) {}

  async findAll() {
    return this.prisma.organization.findMany({
      where: { active: true },
      select: {
        id: true,
        slug: true,
        name: true,
        logoUrl: true,
        primaryColor: true,
        secondaryColor: true,
        _count: { select: { centers: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findBySlug(slug: string) {
    const org = await this.prisma.organization.findUnique({
      where: { slug },
      include: {
        config: true,
        centers: { where: { active: true }, select: { id: true, name: true, code: true } },
      },
    });
    if (!org) throw new NotFoundException(`Organization '${slug}' not found`);
    return org;
  }

  async findOne(id: number) {
    const org = await this.prisma.organization.findUnique({
      where: { id },
      include: { config: true },
    });
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }

  async create(dto: CreateOrganizationDto) {
    const exists = await this.prisma.organization.findUnique({
      where: { slug: dto.slug },
    });
    if (exists) throw new ConflictException('Slug already in use');

    return this.prisma.organization.create({ data: dto });
  }

  async update(id: number, dto: UpdateOrganizationDto) {
    await this.findOne(id);
    return this.prisma.organization.update({ where: { id }, data: dto });
  }

  async updateLogo(id: number, logoUrl: string) {
    await this.findOne(id);
    return this.prisma.organization.update({ where: { id }, data: { logoUrl } });
  }

  async getCentersByOrg(orgId: number) {
    return this.prisma.productionCenter.findMany({
      where: { orgId, active: true },
      orderBy: { name: 'asc' },
    });
  }

  async createCenter(
    orgId: number,
    data: { name: string; location?: string; description?: string },
  ) {
    const code = data.name.toUpperCase().replace(/\s+/g, '-').slice(0, 8);
    const existing = await this.prisma.productionCenter.findFirst({ where: { orgId, code } });
    const finalCode = existing ? `${code.slice(0, 5)}${Date.now().toString().slice(-3)}` : code;
    return this.prisma.productionCenter.create({
      data: { orgId, name: data.name, code: finalCode, location: data.location, description: data.description },
    });
  }

  async getConfig(id: number) {
    await this.findOne(id);
    const config = await this.prisma.orgConfig.findUnique({ where: { orgId: id } });
    if (!config) return null;
    // Never expose smtpPass in plain text
    const { smtpPass, ...safe } = config;
    return { ...safe, smtpPassSet: !!smtpPass };
  }

  async updateConfig(
    id: number,
    data: {
      primaryColor?: string;
      secondaryColor?: string;
      darkMode?: boolean;
      logoFile?: { buffer: Buffer; mimetype: string };
      loginBgFile?: { buffer: Buffer; mimetype: string };
    },
  ) {
    const org = await this.findOne(id);

    // Process logo
    let logoUrl = org.logoUrl;
    if (data.logoFile) {
      if (org.logoUrl) this.uploads.deleteFile(org.logoUrl);
      logoUrl = await this.uploads.saveLogo(data.logoFile.buffer, data.logoFile.mimetype);
    }

    // Process login background — use full-res save, not the logo 400×400 crop
    let loginBg: string | undefined;
    if (data.loginBgFile) {
      const existingConfig = await this.prisma.orgConfig.findUnique({ where: { orgId: id } });
      if (existingConfig?.loginBg) this.uploads.deleteFile(existingConfig.loginBg);
      loginBg = await this.uploads.saveBackground(data.loginBgFile.buffer, data.loginBgFile.mimetype);
    }

    // Update org colors + logo
    const updatedOrg = await this.prisma.organization.update({
      where: { id },
      data: {
        ...(data.primaryColor && { primaryColor: data.primaryColor }),
        ...(data.secondaryColor && { secondaryColor: data.secondaryColor }),
        ...(logoUrl && { logoUrl }),
      },
    });

    // Upsert OrgConfig
    const updatedConfig = await this.prisma.orgConfig.upsert({
      where: { orgId: id },
      update: {
        ...(data.darkMode !== undefined && { darkMode: data.darkMode }),
        ...(loginBg && { loginBg }),
      },
      create: {
        orgId: id,
        darkMode: data.darkMode ?? false,
        ...(loginBg && { loginBg }),
      },
    });

    return { ...updatedOrg, logoUrl, loginBg: updatedConfig.loginBg };
  }

  async updateSmtp(
    id: number,
    data: {
      smtpHost?: string;
      smtpPort?: number;
      smtpUser?: string;
      smtpPass?: string;
      smtpFrom?: string;
      smtpSecure?: boolean;
    },
  ) {
    await this.findOne(id);
    await this.prisma.orgConfig.upsert({
      where: { orgId: id },
      update: data,
      create: { orgId: id, ...data },
    });
    return { ok: true };
  }

  async testSmtp(id: number) {
    const config = await this.prisma.orgConfig.findUnique({ where: { orgId: id } });
    if (!config?.smtpHost) return { ok: false, error: 'No SMTP configured' };
    // Return success if config exists — actual test done via MailerService
    return { ok: true };
  }
}
