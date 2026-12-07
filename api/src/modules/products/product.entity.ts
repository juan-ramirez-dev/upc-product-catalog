import {
  Column,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Subcategory } from '../catalog/subcategory.entity';
import { ProductWarningCode } from './product-warnings';

/**
 * A product belongs to exactly one subcategory; its category comes from that subcategory.
 * UPC uniqueness and format are enforced in the database (see the InitialSchema migration).
 */
@Entity('products')
export class Product {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'upc_code', type: 'char', length: 12 })
  upcCode!: string;

  @Column({ name: 'upc_description', type: 'varchar', length: 255, nullable: true })
  upcDescription!: string | null;

  @Column({ name: 'subcategory_id', type: 'int' })
  subcategoryId!: number;

  @ManyToOne(() => Subcategory, (subcategory) => subcategory.products, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'subcategory_id' })
  subcategory!: Subcategory;

  /** Id the row had in the source CSV. Informational only: the CSV repeats some ids. */
  @Column({ name: 'source_id', type: 'int', nullable: true })
  sourceId!: number | null;

  @Column({ name: 'date_added', type: 'timestamptz', nullable: true })
  dateAdded!: Date | null;

  @Column({ name: 'updated_date', type: 'timestamptz', nullable: true })
  updatedDate!: Date | null;

  @Column({ name: 'added_by', type: 'varchar', length: 255, nullable: true })
  addedBy!: string | null;

  @Column({ name: 'modified_by', type: 'varchar', length: 255, nullable: true })
  modifiedBy!: string | null;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  warnings!: ProductWarningCode[];

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;

  @Column({ name: 'deleted_by', type: 'varchar', length: 255, nullable: true })
  deletedBy!: string | null;
}
