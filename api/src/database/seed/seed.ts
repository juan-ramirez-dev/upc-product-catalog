import * as bcrypt from 'bcryptjs';
import { parse } from 'csv-parse/sync';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { EntityManager } from 'typeorm';
import { Category } from '../../modules/catalog/category.entity';
import { Subcategory } from '../../modules/catalog/subcategory.entity';
import { ImportIssue } from '../../modules/import/import-issue.entity';
import { classifyCsvRows } from '../../modules/import/csv-row.classifier';
import { Product } from '../../modules/products/product.entity';
import { User, UserRole } from '../../modules/users/user.entity';
import dataSource from '../data-source';
import { CATEGORY_NAMES, SUBCATEGORY_NAMES } from './catalog-names';

const BCRYPT_ROUNDS = 10;

const SEED_USERS: { email: string; password: string; role: UserRole }[] = [
  {
    email: 'admin@prueba.local',
    password: process.env.SEED_ADMIN_PASSWORD ?? 'Admin123!',
    role: 'admin',
  },
  {
    email: 'manager@prueba.local',
    password: process.env.SEED_MANAGER_PASSWORD ?? 'Manager123!',
    role: 'manager',
  },
];

const csvPath = (): string =>
  process.env.SEED_CSV_PATH ?? resolve(__dirname, '..', '..', '..', '..', 'data', 'productos.csv');

interface SeedSummary {
  categoriesCreated: number;
  subcategoriesCreated: number;
  productsCreated: number;
  productsAlreadyPresent: number;
  productsWithWarnings: number;
  issuesCreated: number;
  issuesAlreadyPresent: number;
  duplicateRowsIgnored: number;
  usersCreated: number;
}

async function seed(manager: EntityManager, records: string[][]): Promise<SeedSummary> {
  const { products, issues, duplicateRows } = classifyCsvRows(records);
  const summary: SeedSummary = {
    categoriesCreated: 0,
    subcategoriesCreated: 0,
    productsCreated: 0,
    productsAlreadyPresent: 0,
    productsWithWarnings: products.filter((p) => p.warnings.length > 0).length,
    issuesCreated: 0,
    issuesAlreadyPresent: 0,
    duplicateRowsIgnored: duplicateRows.length,
    usersCreated: 0,
  };

  const categories = new Map<string, Category>();
  const subcategories = new Map<string, Subcategory>();

  for (const row of products) {
    let category = categories.get(row.categoryCode);
    if (!category) {
      category = (await manager.findOneBy(Category, { code: row.categoryCode })) ?? undefined;
      if (!category) {
        category = await manager.save(
          manager.create(Category, {
            code: row.categoryCode,
            name: CATEGORY_NAMES[row.categoryCode] ?? null,
          })
        );
        summary.categoriesCreated++;
      }
      categories.set(row.categoryCode, category);
    }

    let subcategory = subcategories.get(row.subcategoryCode);
    if (!subcategory) {
      subcategory =
        (await manager.findOneBy(Subcategory, { code: row.subcategoryCode })) ?? undefined;
      if (!subcategory) {
        subcategory = await manager.save(
          manager.create(Subcategory, {
            code: row.subcategoryCode,
            name: SUBCATEGORY_NAMES[row.subcategoryCode] ?? null,
            categoryId: category.id,
          })
        );
        summary.subcategoriesCreated++;
      }
      subcategories.set(row.subcategoryCode, subcategory);
    }

    // Idempotent: a UPC already in the database (even soft-deleted) is never inserted again,
    // so re-running the load neither duplicates products nor brings back deleted ones.
    const existing = await manager.findOne(Product, {
      where: { upcCode: row.upcCode },
      withDeleted: true,
    });
    if (existing) {
      summary.productsAlreadyPresent++;
      continue;
    }
    await manager.insert(Product, {
      upcCode: row.upcCode,
      upcDescription: row.upcDescription,
      subcategoryId: subcategory.id,
      sourceId: row.sourceId,
      dateAdded: row.dateAdded,
      updatedDate: row.updatedDate,
      addedBy: row.addedBy,
      modifiedBy: row.modifiedBy,
      warnings: row.warnings,
    });
    summary.productsCreated++;
  }

  for (const issue of issues) {
    const result = await manager
      .createQueryBuilder()
      .insert()
      .into(ImportIssue)
      .values(issue)
      .orIgnore()
      .execute();
    if ((result.raw as unknown[]).length > 0) {
      summary.issuesCreated++;
    } else {
      summary.issuesAlreadyPresent++;
    }
  }

  for (const user of SEED_USERS) {
    const existing = await manager.findOneBy(User, { email: user.email });
    if (!existing) {
      await manager.insert(User, {
        email: user.email,
        role: user.role,
        passwordHash: await bcrypt.hash(user.password, BCRYPT_ROUNDS),
      });
      summary.usersCreated++;
    }
  }

  return summary;
}

async function main(): Promise<void> {
  const path = csvPath();
  const records: string[][] = parse(readFileSync(path, 'utf8'), {
    bom: true,
    relax_column_count: true,
    skip_empty_lines: true,
  });

  await dataSource.initialize();
  try {
    const summary = await dataSource.transaction((manager) => seed(manager, records));
    const totals = {
      categories: await dataSource.getRepository(Category).count(),
      subcategories: await dataSource.getRepository(Subcategory).count(),
      products: await dataSource.getRepository(Product).count(),
      pendingRows: await dataSource.getRepository(ImportIssue).count(),
      users: await dataSource.getRepository(User).count(),
    };

    console.log(`\nCarga inicial desde ${path} (${records.length - 1} filas)\n`);
    console.table({
      Categorías: { creadas: summary.categoriesCreated, total: totals.categories },
      Subcategorías: { creadas: summary.subcategoriesCreated, total: totals.subcategories },
      Productos: { creadas: summary.productsCreated, total: totals.products },
      'Filas pendientes (no cargables)': {
        creadas: summary.issuesCreated,
        total: totals.pendingRows,
      },
      Usuarios: { creadas: summary.usersCreated, total: totals.users },
    });
    console.log(`Productos con advertencias en esta carga: ${summary.productsWithWarnings}`);
    console.log(`Productos que ya existían (no se duplicaron): ${summary.productsAlreadyPresent}`);
    console.log(`Filas idénticas repetidas ignoradas: ${summary.duplicateRowsIgnored}\n`);
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error('La carga inicial falló:', error);
  process.exit(1);
});
