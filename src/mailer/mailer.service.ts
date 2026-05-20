import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import * as nodemailer from 'nodemailer';

interface SendOptions {
  to: string;
  subject: string;
  html: string;
  orgId: number;
}

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);

  constructor(private prisma: PrismaService) {}

  private async getTransporter(orgId: number) {
    const config = await this.prisma.orgConfig.findUnique({ where: { orgId } });
    if (!config?.smtpHost || !config?.smtpUser || !config?.smtpPass) {
      return null;
    }
    return nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort ?? 587,
      secure: config.smtpSecure,
      auth: { user: config.smtpUser, pass: config.smtpPass },
    });
  }

  private baseTemplate(org: { name: string; logoUrl?: string | null; primaryColor: string }, body: string) {
    return `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <!-- Header -->
        <tr>
          <td style="background:${org.primaryColor};padding:24px 32px;text-align:center;">
            ${org.logoUrl ? `<img src="${process.env.FRONTEND_URL ?? ''}${org.logoUrl}" height="48" alt="${org.name}" style="max-height:48px;object-fit:contain;">` : ''}
            <h1 style="color:#ffffff;margin:${org.logoUrl ? '12px' : '0'} 0 0;font-size:20px;">${org.name}</h1>
          </td>
        </tr>
        <!-- Body -->
        <tr><td style="padding:32px;">${body}</td></tr>
        <!-- Footer -->
        <tr>
          <td style="background:#f9fafb;padding:16px 32px;text-align:center;border-top:1px solid #e5e7eb;">
            <p style="color:#9ca3af;font-size:12px;margin:0;">Este correo fue enviado por ${org.name} · InvenFlow</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  }

  async send(opts: SendOptions) {
    const transporter = await this.getTransporter(opts.orgId);
    if (!transporter) {
      this.logger.warn(`No SMTP config for org ${opts.orgId} — skipping email to ${opts.to}`);
      return;
    }
    const config = await this.prisma.orgConfig.findUnique({ where: { orgId: opts.orgId } });
    const org = await this.prisma.organization.findUnique({ where: { id: opts.orgId } });
    try {
      await transporter.sendMail({
        from: config?.smtpFrom ?? config?.smtpUser,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
      });
      this.logger.log(`Email sent to ${opts.to} [org ${opts.orgId}]`);
    } catch (err) {
      this.logger.error(`Failed to send email to ${opts.to}: ${err.message}`);
    }
  }

  async sendWelcome(params: {
    to: string;
    name: string;
    orgId: number;
    orgSlug: string;
    setPasswordLink?: string;
  }) {
    const org = await this.prisma.organization.findUnique({ where: { id: params.orgId } });
    if (!org) return;

    const loginUrl = `${process.env.FRONTEND_URL ?? 'http://localhost:5175'}`;
    const body = `
      <h2 style="color:#111827;margin:0 0 16px;">¡Bienvenido/a, ${params.name}!</h2>
      <p style="color:#374151;line-height:1.6;">Tu cuenta en <strong>${org.name}</strong> ha sido creada. Para comenzar, necesitas establecer tu contraseña.</p>
      <div style="background:#f9fafb;border-radius:8px;padding:16px 20px;margin:20px 0;">
        <p style="margin:0 0 8px;color:#6b7280;font-size:13px;">Código de organización</p>
        <p style="margin:0;font-size:20px;font-weight:bold;color:#111827;letter-spacing:2px;">${params.orgSlug}</p>
      </div>
      ${params.setPasswordLink ? `
      <div style="background:#eff6ff;border-radius:8px;padding:16px 20px;margin:20px 0;border:1px solid #bfdbfe;">
        <p style="margin:0 0 8px;color:#1e40af;font-size:13px;font-weight:bold;">Paso 1 — Establece tu contraseña</p>
        <p style="margin:0 0 12px;color:#1e3a8a;font-size:13px;">Haz clic en el botón de abajo para elegir tu contraseña personal. Este enlace expira en 24 horas.</p>
        <div style="text-align:center;">
          <a href="${params.setPasswordLink}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:10px 28px;border-radius:8px;font-weight:bold;font-size:14px;">Establecer contraseña</a>
        </div>
      </div>
      <div style="background:#f9fafb;border-radius:8px;padding:16px 20px;margin:20px 0;">
        <p style="margin:0 0 8px;color:#6b7280;font-size:13px;font-weight:bold;">Paso 2 — Inicia sesión en el sistema</p>
        <ol style="color:#374151;line-height:2;margin:0;padding-left:18px;">
          <li>Visita <a href="${loginUrl}" style="color:${org.primaryColor};">${loginUrl}</a></li>
          <li>Selecciona la organización: <strong>${params.orgSlug}</strong></li>
          <li>Inicia sesión con tu correo y tu nueva contraseña</li>
        </ol>
      </div>` : `
      <p style="color:#374151;line-height:1.6;">Para ingresar al sistema:</p>
      <ol style="color:#374151;line-height:2;">
        <li>Visita <a href="${loginUrl}" style="color:${org.primaryColor};">${loginUrl}</a></li>
        <li>Ingresa el código de organización: <strong>${params.orgSlug}</strong></li>
        <li>Inicia sesión con tu correo y contraseña</li>
      </ol>
      <div style="text-align:center;margin:32px 0 0;">
        <a href="${loginUrl}" style="display:inline-block;background:${org.primaryColor};color:#ffffff;text-decoration:none;padding:12px 32px;border-radius:8px;font-weight:bold;">Ingresar al sistema</a>
      </div>`}`;

    await this.send({
      to: params.to,
      subject: `Bienvenido/a a ${org.name} — InvenFlow`,
      html: this.baseTemplate(org, body),
      orgId: params.orgId,
    });
  }

  async sendMovementNotification(params: {
    to: string;
    ownerName: string;
    assetName: string;
    assetCode: string;
    movedBy: string;
    fromCenter: string;
    toCenter?: string;
    location?: string;
    orgId: number;
  }) {
    const org = await this.prisma.organization.findUnique({ where: { id: params.orgId } });
    if (!org) return;

    const body = `
      <h2 style="color:#111827;margin:0 0 16px;">Notificación de movimiento</h2>
      <p style="color:#374151;">Hola <strong>${params.ownerName}</strong>, te informamos que un activo a tu cargo ha sido movido.</p>
      <div style="background:#f9fafb;border-radius:8px;padding:20px;margin:20px 0;border-left:4px solid ${org.primaryColor};">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr><td style="padding:4px 0;color:#6b7280;font-size:13px;width:40%;">Activo</td>
              <td style="padding:4px 0;color:#111827;font-weight:bold;">${params.assetName}</td></tr>
          <tr><td style="padding:4px 0;color:#6b7280;font-size:13px;">Código</td>
              <td style="padding:4px 0;color:#111827;">${params.assetCode}</td></tr>
          <tr><td style="padding:4px 0;color:#6b7280;font-size:13px;">Movido por</td>
              <td style="padding:4px 0;color:#111827;">${params.movedBy}</td></tr>
          <tr><td style="padding:4px 0;color:#6b7280;font-size:13px;">Desde</td>
              <td style="padding:4px 0;color:#111827;">${params.fromCenter}</td></tr>
          ${params.toCenter ? `<tr><td style="padding:4px 0;color:#6b7280;font-size:13px;">Hacia</td>
              <td style="padding:4px 0;color:#111827;">${params.toCenter}</td></tr>` : ''}
          ${params.location ? `<tr><td style="padding:4px 0;color:#6b7280;font-size:13px;">Ubicación</td>
              <td style="padding:4px 0;color:#111827;">${params.location}</td></tr>` : ''}
        </table>
      </div>
      <p style="color:#6b7280;font-size:13px;">Ingresa al sistema para ver el historial completo de movimientos.</p>`;

    await this.send({
      to: params.to,
      subject: `Movimiento de activo: ${params.assetName} — ${org.name}`,
      html: this.baseTemplate(org, body),
      orgId: params.orgId,
    });
  }

  async sendAddedToOrg(params: {
    to: string;
    name: string;
    orgName: string;
    orgSlug: string;
  }) {
    // Fetch org by slug to get branding + orgId
    const org = await this.prisma.organization.findUnique({ where: { slug: params.orgSlug } });
    if (!org) return;

    const loginUrl = `${process.env.FRONTEND_URL ?? 'http://localhost:5175'}`;
    const body = `
      <h2 style="color:#111827;margin:0 0 16px;">Hola, ${params.name}</h2>
      <p style="color:#374151;line-height:1.6;">
        Has sido agregado/a a la organización <strong>${params.orgName}</strong> en InvenFlow.
        Ya puedes iniciar sesión con tus credenciales existentes.
      </p>
      <div style="background:#f9fafb;border-radius:8px;padding:16px 20px;margin:20px 0;">
        <p style="margin:0 0 8px;color:#6b7280;font-size:13px;">Código de organización</p>
        <p style="margin:0;font-size:20px;font-weight:bold;color:#111827;letter-spacing:2px;">${params.orgSlug}</p>
      </div>
      <p style="color:#374151;line-height:1.6;">Para ingresar:</p>
      <ol style="color:#374151;line-height:2;">
        <li>Visita <a href="${loginUrl}" style="color:${org.primaryColor};">${loginUrl}</a></li>
        <li>Selecciona la organización: <strong>${params.orgSlug}</strong></li>
        <li>Inicia sesión con tu correo y contraseña habituales</li>
      </ol>
      <div style="text-align:center;margin:32px 0 0;">
        <a href="${loginUrl}" style="display:inline-block;background:${org.primaryColor};color:#ffffff;text-decoration:none;padding:12px 32px;border-radius:8px;font-weight:bold;">Ingresar a ${params.orgName}</a>
      </div>`;

    await this.send({
      to: params.to,
      subject: `Acceso a ${params.orgName} — InvenFlow`,
      html: this.baseTemplate(org, body),
      orgId: org.id,
    });
  }

  async testConnection(orgId: number): Promise<{ ok: boolean; error?: string }> {
    const transporter = await this.getTransporter(orgId);
    if (!transporter) return { ok: false, error: 'No hay configuración SMTP para esta organización' };
    try {
      await transporter.verify();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }
}
