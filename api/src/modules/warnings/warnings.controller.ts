import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { WarningsResponse, WarningsService } from './warnings.service';

@ApiTags('Advertencias')
@ApiBearerAuth()
@Controller('warnings')
@Roles('admin')
export class WarningsController {
  constructor(private readonly warningsService: WarningsService) {}

  @Get()
  findAll(): Promise<WarningsResponse> {
    return this.warningsService.findAll();
  }
}
