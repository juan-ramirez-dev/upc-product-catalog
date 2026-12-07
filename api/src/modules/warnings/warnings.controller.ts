import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Roles } from '../../common/decorators/roles.decorator';
import { ImportIssue } from '../import/import-issue.entity';
import { ProductResponse } from '../products/product.response';
import { ProductsService } from '../products/products.service';

export interface PendingRowResponse {
  rowNumber: number;
  sourceId: string | null;
  reasonCode: string;
  reason: string;
  raw: string[];
}

export interface WarningsResponse {
  /** Products in the catalog that work but have data-quality warnings. */
  products: ProductResponse[];
  /** CSV rows that could not become products; kept so no record is lost. */
  pendingRows: PendingRowResponse[];
}

@Controller('warnings')
@Roles('admin')
export class WarningsController {
  constructor(
    private readonly productsService: ProductsService,
    @InjectRepository(ImportIssue) private readonly issues: Repository<ImportIssue>
  ) {}

  @Get()
  async findAll(): Promise<WarningsResponse> {
    const [products, issues] = await Promise.all([
      this.productsService.findWithWarnings(),
      this.issues.find({ order: { rowNumber: 'ASC' } }),
    ]);
    return {
      products,
      pendingRows: issues.map(({ rowNumber, sourceId, reasonCode, reason, raw }) => ({
        rowNumber,
        sourceId,
        reasonCode,
        reason,
        raw,
      })),
    };
  }
}
