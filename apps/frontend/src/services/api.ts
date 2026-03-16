const API_URL = process.env['NEXT_PUBLIC_API_URL'] || 'http://localhost:3001';

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options?.headers || {}),
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(error.message || `HTTP ${res.status}`);
  }

  return res.json();
}

export const api = {
  uploadCsv: async (
    file: File,
    datasetId?: number,
    identifierColumn?: string
  ) => {
    const formData = new FormData();
    if (datasetId) formData.append('datasetId', String(datasetId));
    if (identifierColumn)
      formData.append('identifierColumn', identifierColumn);
    formData.append('file', file);

    return request<{
      datasetId: number;
      filename: string;
      totalRows: number;
      newRecords: number;
      conflicts: any[];
      headers: string[];
      identifierColumn: string;
    }>('/api/csv/upload', { method: 'POST', body: formData });
  },

  getDatasets: () =>
    request<
      {
        id: number;
        filename: string;
        headers: string[];
        identifierColumn: string;
        rowCount: number;
        createdAt: string;
      }[]
    >('/api/csv/datasets'),

  getDataset: (id: number) =>
    request<{
      id: number;
      filename: string;
      headers: string[];
      identifierColumn: string;
      rowCount: number;
    }>(`/api/csv/datasets/${id}`),

  deleteDataset: (id: number) =>
    request<{ success: boolean }>(`/api/csv/datasets/${id}`, {
      method: 'DELETE',
    }),

  getRecords: (params: {
    datasetId?: number;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.datasetId) qs.set('datasetId', String(params.datasetId));
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return request<{
      data: any[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/api/csv/records?${qs}`);
  },

  searchRecords: (params: {
    query: string;
    datasetId?: number;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    qs.set('query', params.query);
    if (params.datasetId) qs.set('datasetId', String(params.datasetId));
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return request<{
      data: any[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/api/csv/search?${qs}`);
  },

  resolveConflict: (resolution: {
    identifier: string;
    existingRecordId: number;
    datasetId: number;
    keepVersion: 'existing' | 'new';
    newData?: Record<string, string>;
  }) =>
    request<{ success: boolean }>('/api/csv/resolve-conflict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(resolution),
    }),
};
