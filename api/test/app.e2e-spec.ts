import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { config as loadEnv } from 'dotenv';
import { createHmac } from 'node:crypto';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import {
  defaultCsvPath,
  readCsv,
  SeedSummary,
  seedDatabase,
} from '../src/database/seed/seed-database';
import { MailService } from '../src/modules/mail/mail.service';
import { createE2eDatabase } from './e2e-database';

/**
 * End-to-end: the real AppModule (guards, pipes, error filter, TypeORM) against a real PostgreSQL,
 * migrated and loaded from data/productos.csv. Only the SMTP transport is replaced, to capture the
 * password-reset emails.
 */

const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const ERROR_KEYS = ['code', 'data', 'fields', 'message', 'requestId'];

const sentEmails: { to: string; link: string }[] = [];
const fakeMailService = {
  sendPasswordReset: (to: string, link: string): Promise<void> => {
    sentEmails.push({ to, link });
    return Promise.resolve();
  },
};

/** A token signed with a secret chosen by an attacker, as the original requirement allowed. */
const forgeAdminToken = (secret: string): string => {
  const encode = (value: object): string =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: 1, email: 'x', role: 'admin' })}`;
  return `${unsigned}.${createHmac('sha256', secret).update(unsigned).digest('base64url')}`;
};

interface ErrorBody {
  code: string;
  message: string;
  requestId: string;
  fields?: { field: string; message: string }[];
  data?: Record<string, unknown>;
}

describe('API (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let seedSummary: SeedSummary;
  let adminToken: string;
  let managerToken: string;

  const api = () => request(app.getHttpServer());
  const login = async (username: string, password: string): Promise<string> => {
    const res = await api().post('/auth/login').send({ username, password }).expect(200);
    return (res.body as { accessToken: string }).accessToken;
  };
  const expectError = (body: unknown, code: string): ErrorBody => {
    const error = body as ErrorBody;
    expect(error.code).toBe(code);
    expect(typeof error.message).toBe('string');
    expect(error.requestId).toBeTruthy();
    // Never technical detail: only the documented keys.
    expect(Object.keys(error).every((key) => ERROR_KEYS.includes(key))).toBe(true);
    return error;
  };

  beforeAll(async () => {
    loadEnv({
      path: [join(__dirname, '..', '.env'), join(__dirname, '..', '..', '.env')],
      quiet: true,
    });
    process.env.JWT_SECRET ??= 'e2e-only-secret';
    // Nest reads the configuration when the testing module is compiled, after this point.
    process.env.DATABASE_URL = await createE2eDatabase(
      process.env.DATABASE_URL ?? 'postgresql://prueba:prueba123@localhost:5432/productos_upc'
    );

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue(fakeMailService)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();

    dataSource = app.get(DataSource);
    await dataSource.runMigrations();
    seedSummary = await seedDatabase(dataSource, readCsv(defaultCsvPath()));

    adminToken = await login('admin@prueba.local', 'Admin123!');
    managerToken = await login('manager@prueba.local', 'Manager123!');
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('HU-01 · initial load', () => {
    it('loads 113 products and 6 pending rows from the 120 CSV rows', () => {
      expect(seedSummary.productsCreated).toBe(113);
      expect(seedSummary.issuesCreated).toBe(6);
      expect(seedSummary.duplicateRowsIgnored).toBe(1);
      expect(seedSummary.usersCreated).toBe(2);
    });

    it('does not duplicate anything when it runs again', async () => {
      const again = await seedDatabase(dataSource, readCsv(defaultCsvPath()));
      expect(again.productsCreated).toBe(0);
      expect(again.productsAlreadyPresent).toBe(113);
      expect(again.issuesCreated).toBe(0);
      expect(again.usersCreated).toBe(0);
    });

    it('lists the subcategories of a category, and the products and category of a subcategory', async () => {
      const subcategories = await api()
        .get('/categories/LAC/subcategories')
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);
      expect((subcategories.body as { code: string }[]).map((s) => s.code)).toEqual([
        'LAC-LEC',
        'LAC-QUE',
        'LAC-YOG',
      ]);

      const res = await api()
        .get('/subcategories/LAC-LEC/products')
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);
      const body = res.body as {
        category: { code: string };
        products: { subCategoryCode: string }[];
      };
      expect(body.category.code).toBe('LAC');
      expect(body.products.length).toBe(11);
      expect(body.products.every((p) => p.subCategoryCode === 'LAC-LEC')).toBe(true);
    });
  });

  describe('HU-03 · authentication', () => {
    it('returns an HS256 token with the role', () => {
      const [header, payload] = adminToken.split('.');
      expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toMatchObject({
        alg: 'HS256',
      });
      expect(JSON.parse(Buffer.from(payload, 'base64url').toString())).toMatchObject({
        role: 'admin',
      });
    });

    it('answers the same 401 for a wrong password and for an unknown user', async () => {
      const wrongPassword = await api()
        .post('/auth/login')
        .send({ username: 'admin@prueba.local', password: 'otra' })
        .expect(401);
      const unknownUser = await api()
        .post('/auth/login')
        .send({ username: 'nadie@prueba.local', password: 'Admin123!' })
        .expect(401);
      expect(expectError(wrongPassword.body, 'AUTH_INVALID_CREDENTIALS').message).toBe(
        'Credenciales incorrectas.'
      );
      expect(expectError(unknownUser.body, 'AUTH_INVALID_CREDENTIALS').message).toBe(
        'Credenciales incorrectas.'
      );
    });

    it('rejects requests without a token or with a forged one (401)', async () => {
      expectError((await api().get('/products').expect(401)).body, 'AUTH_UNAUTHORIZED');
      const forged = await api()
        .get('/products')
        .set('Authorization', `Bearer ${forgeAdminToken('x')}`)
        .set('X-Jwt-Secret', 'x')
        .expect(401);
      expectError(forged.body, 'AUTH_UNAUTHORIZED');
    });

    it('sends security headers', async () => {
      const res = await api().get('/health').expect(200);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-request-id']).toBeTruthy();
    });
  });

  describe('HU-02 and HU-04 · products', () => {
    let createdId: number;

    it('lets the manager list and read products with ISO UTC dates', async () => {
      const list = await api()
        .get('/products')
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);
      expect((list.body as unknown[]).length).toBe(113);

      const detail = await api()
        .get('/products/2')
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(200);
      expect(detail.body).toMatchObject({
        upcCode: '778100434956',
        upcDescription: 'Leche Entera 1L',
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
        dateAdded: '2026-01-19T13:52:50Z',
      });
    });

    it('answers 404 for products that do not exist, including out-of-range ids', async () => {
      for (const id of ['9999', '99999999999', 'abc']) {
        const res = await api()
          .get(`/products/${id}`)
          .set('Authorization', `Bearer ${managerToken}`)
          .expect(404);
        expectError(res.body, 'PRODUCT_NOT_FOUND');
      }
    });

    it('forbids the manager from creating, editing or deleting (403)', async () => {
      const body = { upcCode: '036000291452', categoryCode: 'LAC', subCategoryCode: 'LAC-LEC' };
      const auth = `Bearer ${managerToken}`;
      expectError(
        (await api().post('/products').set('Authorization', auth).send(body).expect(403)).body,
        'AUTH_FORBIDDEN'
      );
      expectError(
        (await api().patch('/products/2').set('Authorization', auth).send(body).expect(403)).body,
        'AUTH_FORBIDDEN'
      );
      expectError(
        (await api().delete('/products/2').set('Authorization', auth).expect(403)).body,
        'AUTH_FORBIDDEN'
      );
    });

    it('requires UPC, category and subcategory (400 with the fields)', async () => {
      const res = await api()
        .post('/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ upcDescription: 'Sin códigos' })
        .expect(400);
      const fields = expectError(res.body, 'VALIDATION_FAILED').fields!.map((f) => f.field);
      expect(fields.sort()).toEqual(['categoryCode', 'subCategoryCode', 'upcCode']);
    });

    it('rejects a subcategory from another category and audit fields sent by the client', async () => {
      const mismatch = await api()
        .post('/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ upcCode: '036000291452', categoryCode: 'BEB', subCategoryCode: 'LAC-LEC' })
        .expect(400);
      expect(expectError(mismatch.body, 'VALIDATION_FAILED').fields![0].field).toBe(
        'subCategoryCode'
      );

      const spoof = await api()
        .post('/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          upcCode: '036000291452',
          categoryCode: 'LAC',
          subCategoryCode: 'LAC-LEC',
          addedBy: 'otra-persona',
        })
        .expect(400);
      expect(expectError(spoof.body, 'VALIDATION_FAILED').fields![0].field).toBe('addedBy');
    });

    it('refuses a UPC that already exists (409) and says which product has it', async () => {
      const res = await api()
        .post('/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ upcCode: '778100434956', categoryCode: 'LAC', subCategoryCode: 'LAC-LEC' })
        .expect(409);
      expect(expectError(res.body, 'PRODUCT_UPC_ALREADY_EXISTS').data).toEqual({
        existingProductId: 2,
      });

      const lookup = await api()
        .get('/products?upcCode=778100434956')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect((lookup.body as { id: number }[]).map((p) => p.id)).toEqual([2]);
    });

    it('creates a product with server-side audit fields', async () => {
      const res = await api()
        .post('/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          upcCode: '036000291452',
          upcDescription: 'Producto e2e',
          categoryCode: 'lac',
          subCategoryCode: 'lac-lec',
        })
        .expect(201);
      const product = res.body as {
        id: number;
        categoryCode: string;
        addedBy: string;
        modifiedBy: string;
        dateAdded: string;
        updatedDate: string;
      };
      createdId = product.id;
      expect(product.categoryCode).toBe('LAC');
      expect(product.addedBy).toBe('admin@prueba.local');
      expect(product.modifiedBy).toBe('admin@prueba.local');
      expect(product.dateAdded).toMatch(ISO_UTC);
      expect(product.updatedDate).toMatch(ISO_UTC);
    });

    it('edits the product', async () => {
      const res = await api()
        .patch(`/products/${createdId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          upcCode: '036000291452',
          upcDescription: 'Producto e2e editado',
          categoryCode: 'LAC',
          subCategoryCode: 'LAC-QUE',
        })
        .expect(200);
      expect(res.body).toMatchObject({
        upcDescription: 'Producto e2e editado',
        subCategoryCode: 'LAC-QUE',
      });
    });

    it('deletes logically: 204, then 404, the row is kept and the UPC can be reused', async () => {
      await api()
        .delete(`/products/${createdId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);
      await api()
        .get(`/products/${createdId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      const [row] = await dataSource.query<
        { deleted_at: Date | null; deleted_by: string | null }[]
      >('SELECT deleted_at, deleted_by FROM products WHERE id = $1', [createdId]);
      expect(row.deleted_at).not.toBeNull();
      expect(row.deleted_by).toBe('admin@prueba.local');

      await api()
        .post('/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          upcCode: '036000291452',
          upcDescription: 'Producto e2e reutilizando el UPC',
          categoryCode: 'LAC',
          subCategoryCode: 'LAC-LEC',
        })
        .expect(201);
    });
  });

  describe('warnings', () => {
    it('shows the products with warnings and the pending rows to the admin only', async () => {
      await api().get('/warnings').set('Authorization', `Bearer ${managerToken}`).expect(403);
      const res = await api()
        .get('/warnings')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      const body = res.body as { products: unknown[]; pendingRows: { reasonCode: string }[] };
      expect(body.products).toHaveLength(7);
      expect(body.pendingRows.map((r) => r.reasonCode).sort()).toEqual([
        'DUPLICATED_UPC',
        'INVALID_COLUMN_COUNT',
        'INVALID_UPC_FORMAT',
        'INVALID_UPC_FORMAT',
        'INVALID_UPC_FORMAT',
        'MISSING_SUBCATEGORY',
      ]);
    });
  });

  describe('password recovery', () => {
    const tokenFromLink = (link: string): string => new URL(link).searchParams.get('token')!;

    it('answers the same for any email and only emails registered users', async () => {
      sentEmails.length = 0;
      const unknown = await api()
        .post('/auth/forgot-password')
        .send({ email: 'nadie@prueba.local' })
        .expect(202);
      const known = await api()
        .post('/auth/forgot-password')
        .send({ email: 'Manager@Prueba.local' })
        .expect(202);
      expect(known.body).toEqual(unknown.body);
      expect(sentEmails).toHaveLength(1);
      expect(sentEmails[0].to).toBe('manager@prueba.local');

      // Cooldown: a second request right away does not send another email.
      await api().post('/auth/forgot-password').send({ email: 'manager@prueba.local' }).expect(202);
      expect(sentEmails).toHaveLength(1);
    });

    it('stores only the hash of the token', async () => {
      const token = tokenFromLink(sentEmails[0].link);
      const rows = await dataSource.query<{ token_hash: string }[]>(
        'SELECT token_hash FROM password_reset_tokens'
      );
      expect(rows).toHaveLength(1);
      expect(rows[0].token_hash).not.toContain(token);
    });

    it('rejects a weak password without consuming the link', async () => {
      const res = await api()
        .post('/auth/reset-password')
        .send({ token: tokenFromLink(sentEmails[0].link), password: 'corta' })
        .expect(400);
      expect(expectError(res.body, 'VALIDATION_FAILED').fields![0].field).toBe('password');
    });

    it('changes the password once; the link cannot be reused', async () => {
      const token = tokenFromLink(sentEmails[0].link);
      await api().post('/auth/reset-password').send({ token, password: 'NuevaClave1' }).expect(200);

      const reused = await api()
        .post('/auth/reset-password')
        .send({ token, password: 'OtraClave2' })
        .expect(400);
      expectError(reused.body, 'AUTH_RESET_TOKEN_INVALID');

      await api()
        .post('/auth/login')
        .send({ username: 'manager@prueba.local', password: 'Manager123!' })
        .expect(401);
      await login('manager@prueba.local', 'NuevaClave1');
    });
  });

  describe('calls written as in the original requirement', () => {
    it('answers 405 to GET /auth/login with credentials in the URL, pointing to POST', async () => {
      const res = await api()
        .get('/auth/login?username=admin@prueba.local&password=Admin123!')
        .set('X-Jwt-Secret', 'x')
        .expect(405);
      expect(res.headers.allow).toBe('POST');
      expect(expectError(res.body, 'AUTH_LOGIN_USE_POST').message).toContain('POST /auth/login');
      expect(JSON.stringify(res.body)).not.toContain('Admin123!');
    });

    it('answers 405 to GET /products/:id/delete and deletes nothing', async () => {
      const res = await api()
        .get('/products/2/delete')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(405);
      expect(res.headers.allow).toBe('DELETE');
      expect(expectError(res.body, 'PRODUCT_DELETE_USE_DELETE').message).toContain(
        'DELETE /products/:id'
      );
      await api().get('/products/2').set('Authorization', `Bearer ${adminToken}`).expect(200);
    });

    it('explains that the token goes in the Authorization header, not in the body', async () => {
      const res = await api()
        .post('/products')
        .send({
          token: adminToken,
          upcCode: '012345678905',
          categoryCode: 'LAC',
          subCategoryCode: 'LAC-LEC',
        })
        .expect(401);
      expectError(res.body, 'AUTH_TOKEN_IN_BODY');
    });
  });

  describe('health', () => {
    it('reports the API and the database', async () => {
      const res = await api().get('/health').expect(200);
      expect(res.body).toMatchObject({ status: 'ok', api: 'ok', database: 'ok' });
    });
  });
});
