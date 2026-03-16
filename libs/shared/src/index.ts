export interface CsvRecord {
  id: number;
  datasetId: number;
  rowIndex: number;
  data: Record<string, string>;
  identifier: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Dataset {
  id: number;
  filename: string;
  headers: string[];
  rowCount: number;
  identifierColumn: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SearchParams {
  query: string;
  page?: number;
  limit?: number;
  datasetId?: number;
}

export interface UploadProgress {
  datasetId: number;
  filename: string;
  progress: number;
  totalRows: number;
  processedRows: number;
  status: 'parsing' | 'uploading' | 'processing' | 'detecting_conflicts' | 'complete' | 'error';
  message?: string;
}

export interface ConflictRecord {
  identifier: string;
  existingData: Record<string, string>;
  newData: Record<string, string>;
  existingRecordId: number;
  datasetId: number;
  differences: FieldDiff[];
}

export interface FieldDiff {
  field: string;
  oldValue: string;
  newValue: string;
}

export interface ConflictResolution {
  identifier: string;
  existingRecordId: number;
  datasetId: number;
  keepVersion: 'existing' | 'new';
}

export enum WsEvents {
  UPLOAD_PROGRESS = 'upload:progress',
  CONFLICTS_DETECTED = 'conflicts:detected',
  CONFLICT_RESOLVED = 'conflict:resolved',
  RECORD_UPDATED = 'record:updated',
  DATASET_UPDATED = 'dataset:updated',
  JOIN_DATASET = 'join:dataset',
  LEAVE_DATASET = 'leave:dataset',
  ERROR = 'error',
}
