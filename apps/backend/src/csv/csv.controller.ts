import {
  Controller,
  Get,
  Post,
  Query,
  Param,
  Delete,
  Req,
  BadRequestException,
  ParseIntPipe,
  Logger,
} from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { CsvService } from './csv.service';
import { CsvGateway } from './csv.gateway';

@Controller('api/csv')
export class CsvController {
  private readonly logger = new Logger(CsvController.name);

  constructor(
    private readonly csvService: CsvService,
    private readonly csvGateway: CsvGateway
  ) { }

  @Post('upload')
  async uploadCsv(@Req() req: FastifyRequest) {
    const file = await (req as any).file();

    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!file.filename.endsWith('.csv')) {
      throw new BadRequestException('Only CSV files are allowed');
    }

    const identifierColumn =
      (file.fields?.['identifierColumn'] as any)?.value || undefined;
    const datasetIdField = (file.fields?.['datasetId'] as any)?.value;
    const datasetId = datasetIdField ? parseInt(datasetIdField, 10) : undefined;

    const buffer = await file.toBuffer();
    const csvContent = buffer.toString('utf-8');

    if (!csvContent.trim()) {
      throw new BadRequestException('CSV file is empty');
    }

    this.logger.log(`Uploading CSV: ${file.filename}`);

    const result = await this.csvService.processCsv(
      csvContent,
      file.filename,
      this.csvGateway,
      identifierColumn,
      datasetId
    );

    return result;
  }

  @Get('datasets')
  async getDatasets() {
    return this.csvService.getDatasets();
  }

  @Get('datasets/:id')
  async getDataset(@Param('id', ParseIntPipe) id: number) {
    return this.csvService.getDataset(id);
  }

  @Delete('datasets/:id')
  async deleteDataset(@Param('id', ParseIntPipe) id: number) {
    await this.csvService.deleteDataset(id);
    return { success: true };
  }

  @Get('records')
  async getRecords(
    @Query('datasetId') datasetId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string
  ) {
    const parsedDatasetId = datasetId ? parseInt(datasetId, 10) : undefined;
    const parsedPage = page ? parseInt(page, 10) : 1;
    const parsedLimit = Math.min(limit ? parseInt(limit, 10) : 20, 100);

    return this.csvService.getRecords(parsedDatasetId, parsedPage, parsedLimit);
  }

  @Get('search')
  async searchRecords(
    @Query('query') query?: string,
    @Query('datasetId') datasetId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string
  ) {
    if (!query?.trim()) {
      throw new BadRequestException('Search query is required');
    }

    const parsedDatasetId = datasetId ? parseInt(datasetId, 10) : undefined;
    const parsedPage = page ? parseInt(page, 10) : 1;
    const parsedLimit = Math.min(limit ? parseInt(limit, 10) : 20, 100);

    return this.csvService.searchRecords(
      query.trim(),
      parsedDatasetId,
      parsedPage,
      parsedLimit
    );
  }

  @Post('resolve-conflict')
  async resolveConflict(@Req() req: FastifyRequest) {
    const body = req.body as {
      identifier: string;
      existingRecordId: number;
      datasetId: number;
      keepVersion: 'existing' | 'new';
      newData?: Record<string, string>;
    };

    if (!body.identifier || !body.existingRecordId || !body.datasetId || !body.keepVersion) {
      throw new BadRequestException('Missing required fields for conflict resolution');
    }

    if (body.keepVersion !== 'existing' && body.keepVersion !== 'new') {
      throw new BadRequestException('keepVersion must be "existing" or "new"');
    }

    const result = await this.csvService.resolveConflict(body, this.csvGateway);
    return result;
  }
}
