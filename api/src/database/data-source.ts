import { config as loadEnv } from 'dotenv';
import { join } from 'node:path';
import { DataSource, DataSourceOptions } from 'typeorm';
import { Category } from '../modules/catalog/category.entity';
import { Subcategory } from '../modules/catalog/subcategory.entity';
import { PasswordResetToken } from '../modules/auth/password-reset-token.entity';
import { ImportIssue } from '../modules/import/import-issue.entity';
import { Product } from '../modules/products/product.entity';
import { User } from '../modules/users/user.entity';

// Local runs read the repo-level .env; in Docker/CI the variables come from the environment.
loadEnv({ path: [join(process.cwd(), '.env'), join(process.cwd(), '..', '.env')], quiet: true });

export const ENTITIES = [Category, Subcategory, Product, User, ImportIssue, PasswordResetToken];

export const buildDataSourceOptions = (url = process.env.DATABASE_URL): DataSourceOptions => ({
  type: 'postgres',
  url,
  entities: ENTITIES,
  migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
  synchronize: false,
  migrationsTableName: 'migrations',
});

/** Used by the TypeORM CLI (migration:run / migration:revert) and by the seed script. */
export default new DataSource(buildDataSourceOptions());
