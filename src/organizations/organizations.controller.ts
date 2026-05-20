import { Controller, Get, Post, Put, Patch, Param, Body, Req, UseGuards, InternalServerErrorException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { OrganizationsService } from './organizations.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { Permissions, PermissionGuard } from '../common/guards/permission.guard';
import { ORGANIZATIONS, CONFIGS, PRODUCTION_CENTERS } from '../permissions/permissions';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Busboy = require('busboy');

/** Parse multipart/form-data from the raw Node.js IncomingMessage */
function parseMultipart(rawReq: any): Promise<{
  fields: Record<string, string>;
  files: Record<string, { buffer: Buffer; mimetype: string }>;
}> {
  return new Promise((resolve, reject) => {
    const fields: Record<string, string> = {};
    const files: Record<string, { buffer: Buffer; mimetype: string }> = {};
    const filePromises: Array<Promise<void>> = [];

    let bb: any;
    try {
      bb = Busboy({ headers: rawReq.headers });
    } catch (err) {
      return reject(new Error(`Multipart parse init failed: ${(err as Error).message}`));
    }

    bb.on('field', (name: string, value: string) => {
      fields[name] = value;
    });

    bb.on('file', (name: string, file: any, info: any) => {
      // Collect each file stream into a buffer, wait until the stream ends
      const fp = new Promise<void>((resFile, rejFile) => {
        const chunks: Buffer[] = [];
        file.on('data', (chunk: Buffer) => chunks.push(chunk));
        file.on('end', () => {
          files[name] = { buffer: Buffer.concat(chunks), mimetype: info.mimeType };
          resFile();
        });
        file.on('error', rejFile);
      });
      filePromises.push(fp);
    });

    bb.on('finish', () => {
      // Wait for all file streams to fully drain before resolving
      Promise.all(filePromises).then(() => resolve({ fields, files })).catch(reject);
    });
    bb.on('error', (err: Error) => reject(err));

    rawReq.pipe(bb);
  });
}

@ApiTags('Organizations')
@ApiBearerAuth()
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly service: OrganizationsService) {}

  // ── Public / low-auth endpoints ─────────────────────────────────────────

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':slug/by-slug')
  findBySlug(@Param('slug') slug: string) {
    return this.service.findBySlug(slug);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(Number(id));
  }

  // ── Centers sub-resource ────────────────────────────────────────────────

  @Get(':id/centers')
  getCenters(@Param('id') id: string) {
    return this.service.getCentersByOrg(Number(id));
  }

  @Post(':id/centers')
  @UseGuards(PermissionGuard)
  @Permissions(PRODUCTION_CENTERS.CENTERS_WRITE)
  createCenter(
    @Param('id') id: string,
    @Body() body: { name: string; location?: string; description?: string },
  ) {
    return this.service.createCenter(Number(id), body);
  }

  // ── Config ──────────────────────────────────────────────────────────────

  @Get(':id/config')
  getConfig(@Param('id') id: string) {
    return this.service.getConfig(Number(id));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @Permissions(ORGANIZATIONS.ORGANIZATIONS_WRITE)
  create(@Body() dto: CreateOrganizationDto) {
    return this.service.create(dto);
  }

  @Put(':id')
  @UseGuards(PermissionGuard)
  @Permissions(ORGANIZATIONS.ORGANIZATIONS_WRITE)
  update(@Param('id') id: string, @Body() dto: CreateOrganizationDto) {
    return this.service.update(Number(id), dto);
  }

  @Patch(':id/config')
  async updateConfig(@Param('id') id: string, @Req() req: any) {
    // Use busboy to parse multipart from the raw Node.js IncomingMessage (req.raw)
    // This bypasses @fastify/multipart decorator issues in NestJS + Fastify
    const rawReq = req.raw ?? req;
    let fields: Record<string, string> = {};
    let logoFile: { buffer: Buffer; mimetype: string } | undefined;
    let loginBgFile: { buffer: Buffer; mimetype: string } | undefined;

    const contentType: string = rawReq.headers?.['content-type'] ?? '';
    if (contentType.includes('multipart/form-data')) {
      try {
        const parsed = await parseMultipart(rawReq);
        fields = parsed.fields;
        if (parsed.files.logo) logoFile = parsed.files.logo;
        if (parsed.files.loginBg) loginBgFile = parsed.files.loginBg;
      } catch (err: any) {
        console.error('[updateConfig] multipart parse error:', err);
        throw new InternalServerErrorException(`File upload failed: ${err?.message ?? 'unknown error'}`);
      }
    }

    return this.service.updateConfig(Number(id), {
      primaryColor: fields.primaryColor,
      secondaryColor: fields.secondaryColor,
      darkMode: fields.darkMode === 'true' ? true : fields.darkMode === 'false' ? false : undefined,
      logoFile,
      loginBgFile,
    });
  }

  @Patch(':id/smtp')
  updateSmtp(@Param('id') id: string, @Body() body: any) {
    return this.service.updateSmtp(Number(id), {
      smtpHost:   body.smtpHost   ?? null,
      smtpPort:   body.smtpPort   ? Number(body.smtpPort) : null,
      smtpUser:   body.smtpUser   ?? null,
      smtpPass:   body.smtpPass   ?? null,
      smtpFrom:   body.smtpFrom   ?? null,
      smtpSecure: body.smtpSecure !== undefined ? Boolean(body.smtpSecure) : true,
    });
  }

  @Post(':id/smtp/test')
  testSmtp(@Param('id') id: string) {
    return this.service.testSmtp(Number(id));
  }
}
