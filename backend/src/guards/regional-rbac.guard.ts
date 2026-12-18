import { Reflector } from '@nestjs/core';
import type { Papel } from '@prisma/client';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service.js';
import { PrismaService } from '../prisma.service.js';

export const Papeis = Reflector.createDecorator<Papel[]>();

@Injectable()
export class RegionalRbacGuard implements CanActivate {
  constructor(
    @Inject(AuthService) private auth: AuthService,
    @Inject(PrismaService) private db: PrismaService,
    @Inject(Reflector) private reflector: Reflector,
  ) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const user = await this.auth.authenticate(request.headers.authorization);
    const allowed = this.reflector.get(Papeis, context.getHandler());
    if (!allowed?.includes(user.papel)) throw new ForbiddenException();
    if (request.params.id) {
      const contract = await this.db.contrato.findUnique({
        where: { cd_contrato: request.params.id },
        select: { cd_regional: true },
      });
      if (!contract) throw new NotFoundException();
      if (contract.cd_regional !== user.cd_regional)
        throw new ForbiddenException();
    }
    request.userRegional = user.cd_regional;
    request.userId = user.id;
    return true;
  }
}
