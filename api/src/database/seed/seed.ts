import { Category } from '../../modules/catalog/category.entity';
import { Subcategory } from '../../modules/catalog/subcategory.entity';
import { ImportIssue } from '../../modules/import/import-issue.entity';
import { Product } from '../../modules/products/product.entity';
import { User } from '../../modules/users/user.entity';
import dataSource from '../data-source';
import { defaultCsvPath, readCsv, seedDatabase } from './seed-database';

/** CLI: pnpm seed (local) or the `seed` service in docker-compose. Prints a summary at the end. */
async function main(): Promise<void> {
  const path = defaultCsvPath();
  const records = readCsv(path);

  await dataSource.initialize();
  try {
    const summary = await seedDatabase(dataSource, records);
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
