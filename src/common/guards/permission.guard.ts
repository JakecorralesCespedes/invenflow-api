import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma.service';

export const PERMISSIONS_KEY = 'permissions';
export const Permissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    const req = context.switchToHttp().getRequest();
    const uuid: string = (req.raw?.firebaseUser ?? req.firebaseUser)?.uid;

    if (!required || required.length === 0) {
      // Still populate dbUser so unguarded endpoints (e.g. categories) can use orgId
      if (uuid) {
        const user = await this.prisma.user.findUnique({
          where: { uuid },
          select: { id: true, isSuperAdmin: true, orgId: true },
        });
        if (user) req['dbUser'] = user;
      }
      return true;
    }

    if (!uuid) throw new ForbiddenException('No user in request');

    const user = await this.prisma.user.findUnique({
      where: { uuid },
      select: { id: true, isSuperAdmin: true, orgId: true },
    });

    if (!user) throw new ForbiddenException('User not found');
    if (user.isSuperAdmin) {
      req['dbUser'] = user;
      return true;
    }

    // Get centerId from header or params
    const centerId =
      Number(req.headers['x-center-id']) || Number(req.params?.centerId);

    if (!centerId) throw new ForbiddenException('Center not specified');

    const userCenter = await this.prisma.userCenter.findUnique({
      where: { userId_centerId: { userId: user.id, centerId } },
      include: {
        role: true,
        center: { select: { orgId: true } },
      },
    });

    if (!userCenter) throw new ForbiddenException('No access to this center');

    const hasPermission = required.some((p) =>
      userCenter.role.allowedPermissions.includes(p),
    );

    if (!hasPermission)
      throw new ForbiddenException('Insufficient permissions');

    // Use the org that owns the active center (supports multi-org users)
    req['dbUser'] = { ...user, orgId: userCenter.center.orgId };
    req['userCenter'] = userCenter;
    return true;
  }
}
