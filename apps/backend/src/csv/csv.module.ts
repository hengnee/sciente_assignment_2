import { Module } from '@nestjs/common';
import { CsvController } from './csv.controller';
import { CsvService } from './csv.service';
import { CsvGateway } from './csv.gateway';

@Module({
  controllers: [CsvController],
  providers: [CsvService, CsvGateway],
  exports: [CsvService],
})
export class CsvModule { }
