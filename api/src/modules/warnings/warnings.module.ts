import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ImportIssue } from '../import/import-issue.entity';
import { ProductsModule } from '../products/products.module';
import { WarningsController } from './warnings.controller';
import { WarningsService } from './warnings.service';

@Module({
  imports: [TypeOrmModule.forFeature([ImportIssue]), ProductsModule],
  controllers: [WarningsController],
  providers: [WarningsService],
})
export class WarningsModule {}
