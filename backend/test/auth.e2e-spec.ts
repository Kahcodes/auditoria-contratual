import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';

it('autentica no banco e ignora a regional declarada pelo cliente', async () => {
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = module.createNestApplication();
  await app.init();
  try {
    const api = request(app.getHttpServer());
    await api.get('/contracts').set('x-regional', 'ADMIN').expect(401);
    await api
      .post('/auth/login')
      .send({ login: 'centro', password: 'incorreta' })
      .expect(401);
    for (const [login, password, regional, other] of [
      [
        'centro',
        process.env.DEMO_CENTRO_PASSWORD,
        'CENTRO-OESTE',
        'CT-2026-002',
      ],
      ['norte', process.env.DEMO_NORTE_PASSWORD, 'NORTE', 'CT-2026-001'],
    ] as const) {
      const { body } = await api
        .post('/auth/login')
        .send({ login, password })
        .expect(200);
      expect(body.regional).toBe(regional);
      expect(body.senhaHash).toBeUndefined();
      const auth = 'Bearer ' + body.token;
      await api
        .get('/contracts')
        .set('Authorization', auth + 'x')
        .expect(401);
      const result = await api
        .get('/contracts')
        .set('Authorization', auth)
        .set('x-regional', 'ADMIN')
        .expect(200);
      expect([
        ...new Set(
          result.body.map((c: { cd_regional: string }) => c.cd_regional),
        ),
      ]).toEqual([regional]);
      await api
        .get('/contracts/' + result.body[0].cd_contrato + '/audit')
        .set('Authorization', auth)
        .expect(200);
      for (const route of ['audit', 'ask', 'draft'])
        await api
          .get('/contracts/' + other + '/' + route)
          .set('Authorization', auth)
          .expect(403);
      await api
        .post('/contracts/' + other + '/decisions')
        .set('Authorization', auth)
        .expect(403);
    }
  } finally {
    await app.close();
  }
}, 15000);

it('permite consulta ao leitor e reserva decisões ao auditor da regional', async () => {
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = module.createNestApplication();
  await app.init();
  try {
    const api = request(app.getHttpServer());
    const { body: reader } = await api
      .post('/auth/login')
      .send({
        login: 'leitor',
        password: process.env.DEMO_LEITOR_PASSWORD,
        papel: 'AUDITOR',
      })
      .expect(200);
    expect(reader.papel).toBe('LEITOR');
    const auth = 'Bearer ' + reader.token;
    const base = '/contracts/CT-2026-001';
    const list = await api
      .get('/contracts')
      .set('Authorization', auth)
      .expect(200);
    expect([
      ...new Set(list.body.map((c: { cd_regional: string }) => c.cd_regional)),
    ]).toEqual(['CENTRO-OESTE']);
    await api
      .get(base + '/audit')
      .set('Authorization', auth)
      .expect(200);
    await api
      .get('/contracts/CT-2026-002/audit')
      .set('Authorization', auth)
      .expect(403);
    await api
      .get(base + '/ask')
      .set('Authorization', auth)
      .expect(200);
    await api
      .get(base + '/ask?movimento=demo-3')
      .set('Authorization', auth)
      .expect(404);
    await api
      .get(base + '/ask?q=%20')
      .set('Authorization', auth)
      .expect(400);
    await api
      .get(base + '/draft?movimento=demo-1&alerta=SLA_ABAIXO_META')
      .set('Authorization', auth)
      .expect(403);
    const decision = {
      movimento_id: 'demo-1',
      codigo: 'SLA_ABAIXO_META',
      acao: 'APROVAR',
    };
    await api
      .post(base + '/decisions')
      .set('Authorization', auth)
      .set('x-role', 'AUDITOR')
      .send({ ...decision, papel: 'AUDITOR' })
      .expect(403);
    const { body: auditor } = await api
      .post('/auth/login')
      .send({ login: 'centro', password: process.env.DEMO_CENTRO_PASSWORD })
      .expect(200);
    for (const [movimento_id, status] of [
      ['demo-2', 400],
      ['demo-3', 404],
    ] as const) {
      await api
        .post(base + '/decisions')
        .set('Authorization', 'Bearer ' + auditor.token)
        .send({ ...decision, movimento_id })
        .expect(status);
    }
    expect(auditor.papel).toBe('AUDITOR');
    await api
      .post(base + '/decisions')
      .set('Authorization', 'Bearer ' + auditor.token)
      .send({ ...decision, acao: 'REJEITAR' })
      .expect(400);
  } finally {
    await app.close();
  }
}, 15000);
