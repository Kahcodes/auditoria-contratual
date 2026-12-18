import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { SignJWT, jwtVerify } from 'jose';
import { PrismaService } from '../prisma.service.js';
import { matches } from './password.js';

@Injectable()
export class AuthService {
  private key = new TextEncoder().encode(process.env.JWT_SECRET ?? '');
  constructor(@Inject(PrismaService) private db: PrismaService) {
    if (this.key.length < 32)
      throw new Error('Configure JWT_SECRET na raiz (mínimo 32 bytes)');
  }
  async login(body: unknown) {
    const { login, password } = (body ?? {}) as Record<string, unknown>;
    if (
      typeof login !== 'string' ||
      login.length > 64 ||
      typeof password !== 'string' ||
      password.length > 128
    )
      throw new UnauthorizedException();
    const user = await this.db.usuario.findUnique({ where: { login } });
    const valid = await matches(
      password,
      user?.senhaHash ?? '0:' + '00'.repeat(64),
    );
    if (!user || !valid) throw new UnauthorizedException();
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime('30m')
      .sign(this.key);
    return {
      token,
      papel: user.papel,
      login: user.login,
      regional: user.cd_regional,
    };
  }
  async authenticate(header?: string) {
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException();
    const result = await jwtVerify(header.slice(7), this.key, {
      algorithms: ['HS256'],
      requiredClaims: ['sub', 'exp'],
    }).catch(() => null);
    if (!result?.payload.sub) throw new UnauthorizedException();
    const user = await this.db.usuario.findUnique({
      where: { id: result.payload.sub },
      select: { papel: true, id: true, cd_regional: true },
    });
    if (!user) throw new UnauthorizedException();
    return user;
  }
}
