export class UploadCsvDto {
  datasetId?: number;
  identifierColumn?: string;
}

export class PaginationDto {
  page?: number;
  limit?: number;
}

export class SearchDto {
  query!: string;
  page?: number;
  limit?: number;
  datasetId?: number;
}

export class ResolveConflictDto {
  identifier!: string;
  existingRecordId!: number;
  datasetId!: number;
  keepVersion!: 'existing' | 'new';
  newData?: Record<string, string>;
}
