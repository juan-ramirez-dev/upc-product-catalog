import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { Public } from '../../common/decorators/public.decorator';
import { toIsoUtc } from '../../common/utils/dates';

export interface HealthResponse {
  status: 'ok' | 'error';
  api: 'ok';
  database: 'ok' | 'error';
  timestamp: string;
}

/** Used by the docker-compose healthcheck and by load balancers. Returns 503 if the database is down. */
@ApiTags('Salud')
@Controller('health')
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @Public()
  @Get()
  async check(@Res({ passthrough: true }) res: Response): Promise<HealthResponse> {
    let database: HealthResponse['database'] = 'ok';
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      database = 'error';
      res.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return {
      status: database === 'ok' ? 'ok' : 'error',
      api: 'ok',
      database,
      timestamp: toIsoUtc(new Date()),
    };
  }
}
