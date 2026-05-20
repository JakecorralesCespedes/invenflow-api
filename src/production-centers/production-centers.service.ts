import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { FirebaseService } from '../common/firebase.service';
import { MailerService } from '../mailer/mailer.service';

@Injectable()
export class ProductionCentersService {
  constructor(
    private prisma: PrismaService,
    private firebase: FirebaseService,
    private mailer: MailerService,
  ) {}

  async findByOrg(orgId: number) {
    return this.prisma.productionCenter.findMany({
      where: { orgId },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: number) {
    const center = await this.prisma.productionCenter.findUnique({ where: { id } });
    if (!center) throw new NotFoundException('Production center not found');
    return center;
  }

  async create(orgId: number, data: { name: string; location?: string; description?: string }) {
    const code = data.name.toUpperCase().replace(/\s+/g, '-').slice(0, 6);
    const existing = await this.prisma.productionCenter.findFirst({ where: { orgId, code } });
    const finalCode = existing ? `${code}${Date.now().toString().slice(-3)}` : code;

    return this.prisma.productionCenter.create({
      data: { orgId, name: data.name, code: finalCode, location: data.location, description: data.description },
    });
  }

  async update(id: number, data: { name?: string; location?: string; description?: string }) {
    await this.findOne(id);
    return this.prisma.productionCenter.update({ where: { id }, data });
  }

  async getUsers(centerId: number) {
    return this.prisma.userCenter.findMany({
      where: { centerId },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        role: { select: { id: true, name: true } },
      },
    });
  }

  /**
   * Agrega un usuario a un centro.
   *
   * Casos:
   *   1. Usuario ya existe en la BD → solo lo vincula al centro y notifica.
   *   2. Usuario existe en Firebase pero no en la BD → crea registro en BD,
   *      vincula al centro y notifica.
   *   3. Usuario no existe en ningún lado → crea en Firebase con contraseña
   *      temporal, crea en BD, vincula y envía bienvenida con credenciales.
   */
  async addUser(
    centerId: number,
    data: { email: string; name?: string; roleId?: number },
  ) {
    const center = await this.prisma.productionCenter.findUnique({
      where: { id: centerId },
      include: { org: { select: { id: true, name: true, slug: true } } },
    });
    if (!center) throw new NotFoundException('Centro no encontrado');

    let dbUser = await this.prisma.user.findFirst({ where: { email: data.email } });

    if (!dbUser) {
      // ── Usuario NO existe en la BD ───────────────────────────────────
      let firebaseUid: string;
      let isNewFirebaseUser = false;

      try {
        // ¿Ya tiene cuenta Firebase? (puede ser de otra app/entorno)
        const fbUser = await this.firebase.getAuth().getUserByEmail(data.email);
        firebaseUid = fbUser.uid;
        if (!data.name && fbUser.displayName) data.name = fbUser.displayName;
      } catch {
        // No existe en Firebase → crear cuenta sin contraseña
        // El usuario establecerá su propia contraseña desde el enlace que le llega
        const fbUser = await this.firebase.getAuth().createUser({
          email: data.email,
          displayName: data.name ?? data.email.split('@')[0],
        });
        firebaseUid = fbUser.uid;
        isNewFirebaseUser = true;
      }

      const displayName = data.name ?? data.email.split('@')[0];

      dbUser = await this.prisma.user.create({
        data: {
          orgId: center.org.id,
          uuid: firebaseUid,
          name: displayName,
          email: data.email,
        },
      });

      // Generar enlace para que el usuario establezca su propia contraseña
      let setPasswordLink: string | undefined;
      if (isNewFirebaseUser) {
        try {
          setPasswordLink = await this.firebase.getAuth()
            .generatePasswordResetLink(data.email);
        } catch {
          // Si falla el enlace, igual se crea el usuario; puede hacer reset manual
        }
      }

      this.mailer.sendWelcome({
        to: data.email,
        name: displayName,
        orgId: center.org.id,
        orgSlug: center.org.slug,
        setPasswordLink,
      }).catch(() => {});

    } else {
      // ── Usuario YA existe en la BD ───────────────────────────────────
      // Usamos sus datos originales (nombre real, etc.) sin importar lo que
      // haya escrito el admin en el formulario — evita inconsistencias.
      const alreadyIn = await this.prisma.userCenter.findUnique({
        where: { userId_centerId: { userId: dbUser.id, centerId } },
      });

      if (!alreadyIn) {
        // Solo notificar cuando es un acceso nuevo a esta org
        this.mailer.sendAddedToOrg({
          to: dbUser.email,
          name: dbUser.name,
          orgName: center.org.name,
          orgSlug: center.org.slug,
        }).catch(() => {});
      }
    }

    // Si no se especificó rol, usar el primero disponible en la org del centro
    let roleId = data.roleId;
    if (!roleId) {
      const defaultRole = await this.prisma.role.findFirst({
        where: { orgId: center.org.id },
        orderBy: { id: 'asc' },
      });
      if (!defaultRole) throw new NotFoundException('No hay roles definidos en esta organización');
      roleId = defaultRole.id;
    }

    return this.prisma.userCenter.upsert({
      where: { userId_centerId: { userId: dbUser.id, centerId } },
      update: { roleId },
      create: { userId: dbUser.id, centerId, roleId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        role: { select: { id: true, name: true } },
      },
    });
  }

  async updateUserRole(centerId: number, userId: number, roleId: number) {
    return this.prisma.userCenter.update({
      where: { userId_centerId: { userId, centerId } },
      data: { roleId },
    });
  }

  async removeUser(centerId: number, userId: number) {
    return this.prisma.userCenter.delete({
      where: { userId_centerId: { userId, centerId } },
    });
  }
}
