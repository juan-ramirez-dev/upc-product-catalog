import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Category 1→N Subcategory 1→N Product, plus users and the rows the CSV import could not load.
 * Written by hand so every constraint is explicit and reviewable.
 */
export class InitialSchema1796680000000 implements MigrationInterface {
  name = 'InitialSchema1796680000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" SERIAL PRIMARY KEY,
        "code" varchar(20) NOT NULL,
        "name" varchar(100),
        CONSTRAINT "uq_categories_code" UNIQUE ("code")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "subcategories" (
        "id" SERIAL PRIMARY KEY,
        "code" varchar(20) NOT NULL,
        "name" varchar(100),
        "category_id" integer NOT NULL,
        CONSTRAINT "uq_subcategories_code" UNIQUE ("code"),
        CONSTRAINT "fk_subcategories_category" FOREIGN KEY ("category_id")
          REFERENCES "categories" ("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "ix_subcategories_category_id" ON "subcategories" ("category_id")`
    );

    await queryRunner.query(`
      CREATE TABLE "products" (
        "id" SERIAL PRIMARY KEY,
        "upc_code" char(12) NOT NULL,
        "upc_description" varchar(255),
        "subcategory_id" integer NOT NULL,
        "source_id" integer,
        "date_added" timestamptz,
        "updated_date" timestamptz,
        "added_by" varchar(255),
        "modified_by" varchar(255),
        "warnings" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "deleted_at" timestamptz,
        "deleted_by" varchar(255),
        CONSTRAINT "chk_products_upc_code_digits" CHECK ("upc_code" ~ '^[0-9]{12}$'),
        CONSTRAINT "fk_products_subcategory" FOREIGN KEY ("subcategory_id")
          REFERENCES "subcategories" ("id") ON DELETE RESTRICT
      )
    `);
    // Unique among active products only: a soft-deleted product does not block reusing its UPC.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_products_upc_code_active" ON "products" ("upc_code") WHERE "deleted_at" IS NULL`
    );
    await queryRunner.query(
      `CREATE INDEX "ix_products_subcategory_id" ON "products" ("subcategory_id")`
    );

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" SERIAL PRIMARY KEY,
        "email" varchar(255) NOT NULL,
        "password_hash" varchar(100) NOT NULL,
        "role" varchar(20) NOT NULL,
        CONSTRAINT "uq_users_email" UNIQUE ("email"),
        CONSTRAINT "chk_users_role" CHECK ("role" IN ('admin', 'manager'))
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "import_issues" (
        "id" SERIAL PRIMARY KEY,
        "row_number" integer NOT NULL,
        "source_id" varchar(50),
        "reason_code" varchar(50) NOT NULL,
        "reason" varchar(500) NOT NULL,
        "raw" jsonb NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_import_issues_row_number" UNIQUE ("row_number")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "import_issues"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TABLE "products"`);
    await queryRunner.query(`DROP TABLE "subcategories"`);
    await queryRunner.query(`DROP TABLE "categories"`);
  }
}
