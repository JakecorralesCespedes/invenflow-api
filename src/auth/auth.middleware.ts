import {
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';
import * as admin from 'firebase-admin';

export type AuthenticatedRequest = FastifyRequest['raw'] & {
  firebaseUser: admin.auth.DecodedIdToken;
};

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  private getToken(req: FastifyRequest['raw']): string {
    const auth = req.headers.authorization;
    if (!auth) throw new UnauthorizedException('No authorization header');
    return auth.split(' ')[1];
  }

  async use(
    req: FastifyRequest['raw'],
    _res: FastifyReply['raw'],
    next: () => void,
  ) {
    if (req.method === 'OPTIONS') return next();
    if (req.url?.startsWith('/uploads')) return next();
    try {
      const token = this.getToken(req);
      req['firebaseUser'] = await admin.auth().verifyIdToken(token);
      next();
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
