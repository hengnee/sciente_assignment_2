import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { parse } from 'csv-parse/sync';
import { eq, sql, and, ilike, or, count } from 'drizzle-orm';
import { DRIZZLE_TOKEN, DrizzleDB } from '../database/drizzle.provider';
import * as schema from '../database/schema';
import { CsvGateway } from './csv.gateway';
import {
  ConflictRecord,
  FieldDiff,
  PaginatedResponse,
  UploadProgress,
  WsEvents,
} from '@sciente/shared';

@Injectable()
export class CsvService {
  private readonly logger = new Logger(CsvService.name);

  constructor(
    @Inject(DRIZZLE_TOKEN) private readonly db: DrizzleDB,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache
  ) { }

  async processCsv(
    csvContent: string,
    filename: string,
    gateway: CsvGateway,
    identifierColumn?: string,
    existingDatasetId?: number
  ) {
    // Parse CSV
    const rawRecords: Record<string, string>[] = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
    });

    if (rawRecords.length === 0) {
      throw new Error('CSV file contains no data rows');
    }

    const headers = Object.keys(rawRecords[0]);
    const idCol = identifierColumn || headers[0];

    if (!headers.includes(idCol)) {
      throw new Error(`Identifier column "${idCol}" not found in CSV headers`);
    }

    // Determine target dataset
    let datasetId: number;

    if (existingDatasetId) {
      const existing = await this.db
        .select()
        .from(schema.datasets)
        .where(eq(schema.datasets.id, existingDatasetId))
        .limit(1);

      if (existing.length === 0) {
        throw new NotFoundException(`Dataset ${existingDatasetId} not found`);
      }
      datasetId = existingDatasetId;
    } else {
      // Create new dataset
      const [dataset] = await this.db
        .insert(schema.datasets)
        .values({
          filename,
          headers,
          identifierColumn: idCol,
          rowCount: 0,
        })
        .returning();
      datasetId = dataset.id;
    }

    // Emit initial progress
    const progress: UploadProgress = {
      datasetId,
      filename,
      progress: 0,
      totalRows: rawRecords.length,
      processedRows: 0,
      status: 'processing',
    };
    gateway.emitToDataset(datasetId, WsEvents.UPLOAD_PROGRESS, progress);

    // Get existing records for conflict detection
    const existingRecords = await this.db
      .select()
      .from(schema.records)
      .where(eq(schema.records.datasetId, datasetId));

    const existingMap = new Map<string, schema.RecordSelect>();
    for (const rec of existingRecords) {
      existingMap.set(rec.identifier, rec);
    }

    const conflicts: ConflictRecord[] = [];
    const newRecords: schema.RecordInsert[] = [];
    let processedRows = 0;

    for (const [index, row] of rawRecords.entries()) {
      const identifier = row[idCol] || '';
      const existingRecord = existingMap.get(identifier);

      if (existingRecord) {
        // Conflict detected
        const differences = this.computeDiff(existingRecord.data, row);
        if (differences.length > 0) {
          conflicts.push({
            identifier,
            existingData: existingRecord.data,
            newData: row,
            existingRecordId: existingRecord.id,
            datasetId,
            differences,
          });
        }
      } else {
        newRecords.push({
          datasetId,
          rowIndex: existingRecords.length + index,
          data: row,
          identifier,
        });
      }

      processedRows++;
      if (processedRows % 50 === 0 || processedRows === rawRecords.length) {
        progress.processedRows = processedRows;
        progress.progress = Math.round(
          (processedRows / rawRecords.length) * 80
        );
        progress.status = 'processing';
        gateway.emitToDataset(datasetId, WsEvents.UPLOAD_PROGRESS, progress);
      }
    }

    // Insert new (non-conflicting) records in batches
    if (newRecords.length > 0) {
      const batchSize = 100;
      for (let i = 0; i < newRecords.length; i += batchSize) {
        const batch = newRecords.slice(i, i + batchSize);
        await this.db.insert(schema.records).values(batch);
      }
    }

    // Update dataset row count
    const [totalCount] = await this.db
      .select({ count: count() })
      .from(schema.records)
      .where(eq(schema.records.datasetId, datasetId));

    await this.db
      .update(schema.datasets)
      .set({
        rowCount: totalCount.count,
        updatedAt: new Date(),
      })
      .where(eq(schema.datasets.id, datasetId));

    // Emit conflict detection status
    if (conflicts.length > 0) {
      progress.progress = 90;
      progress.status = 'detecting_conflicts';
      progress.message = `${conflicts.length} conflict(s) detected`;
      gateway.emitToDataset(datasetId, WsEvents.UPLOAD_PROGRESS, progress);
      gateway.emitToDataset(datasetId, WsEvents.CONFLICTS_DETECTED, conflicts);
    }

    // Emit completion
    progress.progress = 100;
    progress.status = 'complete';
    progress.processedRows = rawRecords.length;
    progress.message = `Uploaded ${newRecords.length} new records. ${conflicts.length} conflict(s) found.`;
    gateway.emitToDataset(datasetId, WsEvents.UPLOAD_PROGRESS, progress);

    // Invalidate cache
    await this.invalidateCache(datasetId);

    // Notify all clients that a dataset was updated
    gateway.emitToAll(WsEvents.DATASET_UPDATED, {
      datasetId,
      newRecords: newRecords.length,
      conflicts: conflicts.length,
    });

    return {
      datasetId,
      filename,
      totalRows: rawRecords.length,
      newRecords: newRecords.length,
      conflicts,
      headers,
      identifierColumn: idCol,
    };
  }

  async resolveConflict(
    resolution: {
      identifier: string;
      existingRecordId: number;
      datasetId: number;
      keepVersion: 'existing' | 'new';
      newData?: Record<string, string>;
    },
    gateway: CsvGateway
  ) {
    const existing = await this.db
      .select()
      .from(schema.records)
      .where(eq(schema.records.id, resolution.existingRecordId))
      .limit(1);

    if (existing.length === 0) {
      throw new NotFoundException('Record not found');
    }

    if (resolution.keepVersion === 'new' && resolution.newData) {
      await this.db
        .update(schema.records)
        .set({
          data: resolution.newData,
          updatedAt: new Date(),
        })
        .where(eq(schema.records.id, resolution.existingRecordId));
    }

    await this.invalidateCache(resolution.datasetId);

    // Broadcast resolution to all connected clients
    gateway.emitToDataset(
      resolution.datasetId,
      WsEvents.CONFLICT_RESOLVED,
      {
        identifier: resolution.identifier,
        recordId: resolution.existingRecordId,
        keepVersion: resolution.keepVersion,
        updatedData:
          resolution.keepVersion === 'new'
            ? resolution.newData
            : existing[0].data,
      }
    );

    return { success: true, resolution };
  }

  async getDatasets() {
    return this.db
      .select()
      .from(schema.datasets)
      .orderBy(schema.datasets.createdAt);
  }

  async getDataset(id: number) {
    const [dataset] = await this.db
      .select()
      .from(schema.datasets)
      .where(eq(schema.datasets.id, id))
      .limit(1);

    if (!dataset) {
      throw new NotFoundException(`Dataset ${id} not found`);
    }

    return dataset;
  }

  async deleteDataset(id: number) {
    const [dataset] = await this.db
      .select()
      .from(schema.datasets)
      .where(eq(schema.datasets.id, id))
      .limit(1);

    if (!dataset) {
      throw new NotFoundException(`Dataset ${id} not found`);
    }

    await this.db
      .delete(schema.datasets)
      .where(eq(schema.datasets.id, id));

    await this.invalidateCache(id);
  }

  async getRecords(
    datasetId: number | undefined,
    page: number,
    limit: number
  ): Promise<PaginatedResponse<schema.RecordSelect>> {
    const cacheKey = `records:${datasetId || 'all'}:${page}:${limit}`;

    const cached = await this.cacheManager.get<string>(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const offset = (page - 1) * limit;
    const conditions = datasetId
      ? eq(schema.records.datasetId, datasetId)
      : undefined;

    const [data, [totalResult]] = await Promise.all([
      this.db
        .select()
        .from(schema.records)
        .where(conditions)
        .orderBy(schema.records.id)
        .limit(limit)
        .offset(offset),
      this.db
        .select({ count: count() })
        .from(schema.records)
        .where(conditions),
    ]);

    const total = totalResult.count;
    const result: PaginatedResponse<schema.RecordSelect> = {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };

    await this.cacheManager.set(cacheKey, JSON.stringify(result), 30000);

    return result;
  }

  async searchRecords(
    query: string,
    datasetId: number | undefined,
    page: number,
    limit: number
  ): Promise<PaginatedResponse<schema.RecordSelect>> {
    const offset = (page - 1) * limit;
    const searchPattern = `%${query}%`;

    // Search using JSONB cast to text with ILIKE
    const searchCondition = sql`CAST(${schema.records.data} AS TEXT) ILIKE ${searchPattern}`;

    const conditions = datasetId
      ? and(eq(schema.records.datasetId, datasetId), searchCondition)
      : searchCondition;

    const [data, [totalResult]] = await Promise.all([
      this.db
        .select()
        .from(schema.records)
        .where(conditions)
        .orderBy(schema.records.id)
        .limit(limit)
        .offset(offset),
      this.db
        .select({ count: count() })
        .from(schema.records)
        .where(conditions),
    ]);

    const total = totalResult.count;
    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  private computeDiff(
    existingData: Record<string, string>,
    newData: Record<string, string>
  ): FieldDiff[] {
    const diffs: FieldDiff[] = [];
    const allKeys = new Set([
      ...Object.keys(existingData),
      ...Object.keys(newData),
    ]);

    for (const key of allKeys) {
      const oldVal = existingData[key] ?? '';
      const newVal = newData[key] ?? '';
      if (oldVal !== newVal) {
        diffs.push({ field: key, oldValue: oldVal, newValue: newVal });
      }
    }

    return diffs;
  }

  private async invalidateCache(datasetId: number) {
    try {
      // Reset the store to invalidate related cache entries
      await this.cacheManager.reset();
    } catch {
      this.logger.warn('Failed to invalidate cache');
    }
  }
}
