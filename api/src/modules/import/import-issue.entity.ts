import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** A CSV row that could not become a product without breaking a hard rule. Nothing is lost. */
@Entity('import_issues')
export class ImportIssue {
  @PrimaryGeneratedColumn()
  id!: number;

  /** Line number in the CSV file (the header is line 1). */
  @Column({ name: 'row_number', type: 'int', unique: true })
  rowNumber!: number;

  @Column({ name: 'source_id', type: 'varchar', length: 50, nullable: true })
  sourceId!: string | null;

  @Column({ name: 'reason_code', type: 'varchar', length: 50 })
  reasonCode!: string;

  @Column({ type: 'varchar', length: 500 })
  reason!: string;

  /** The raw cells exactly as they came in the file. */
  @Column({ type: 'jsonb' })
  raw!: string[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
