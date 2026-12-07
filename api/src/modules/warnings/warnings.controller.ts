import { Controller, Get } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { WarningsResponse, WarningsService } from './warnings.service';

@Controller('warnings')
@Roles('admin')
export class WarningsController {
  constructor(private readonly warningsService: WarningsService) {}

  @Get()
  findAll(): Promise<WarningsResponse> {
    return this.warningsService.findAll();
  }
}
