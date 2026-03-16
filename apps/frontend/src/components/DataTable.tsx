'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import styles from './DataTable.module.scss';

interface DataTableProps {
  datasetId: number | null;
  searchQuery: string;
}

interface PaginatedData {
  data: Array<{
    id: number;
    datasetId: number;
    rowIndex: number;
    data: Record<string, string>;
    identifier: string;
  }>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function DataTable({ datasetId, searchQuery }: DataTableProps) {
  const [pageData, setPageData] = useState<PaginatedData | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const limit = 20;

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      let result: PaginatedData;

      if (searchQuery.trim()) {
        result = await api.searchRecords({
          query: searchQuery,
          datasetId: datasetId ?? undefined,
          page: currentPage,
          limit,
        });
      } else {
        result = await api.getRecords({
          datasetId: datasetId ?? undefined,
          page: currentPage,
          limit,
        });
      }

      setPageData(result);
    } catch (err: any) {
      setError(err.message || 'Failed to load records');
    } finally {
      setLoading(false);
    }
  }, [datasetId, searchQuery, currentPage]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Reset to page 1 when search or dataset changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, datasetId]);

  if (error) {
    return (
      <div className="card">
        <div className={styles.errorBox}>
          {error}
        </div>
      </div>
    );
  }

  const records = pageData?.data || [];
  const headers =
    records.length > 0 ? Object.keys(records[0].data) : [];

  return (
    <div className={styles.tableCard}>
      <div className={styles.headerRow}>
        <h2 className={styles.title}>
          Records
          {pageData && (
            <span className={styles.totalCount}>
              ({pageData.total} total)
            </span>
          )}
        </h2>
        {loading && (
          <span className="badge-blue">Loading...</span>
        )}
      </div>

      {records.length === 0 && !loading ? (
        <p className={styles.emptyState}>
          {searchQuery
            ? 'No records match your search'
            : 'No records to display. Upload a CSV file to get started.'}
        </p>
      ) : (
        <>
          <div className={styles.tableWrapper}>
            <table className="data-table" data-testid="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  {headers.map((header) => (
                    <th key={header}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    <td className={styles.rowIndex}>
                      {record.rowIndex + 1}
                    </td>
                    {headers.map((header) => (
                      <td key={header}>{record.data[header] ?? ''}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pageData && pageData.totalPages > 1 && (
            <div className={styles.paginationBar}>
              <div className={styles.pageInfo}>
                Page {pageData.page} of {pageData.totalPages}
              </div>
              <div className={styles.pageButtons}>
                <button
                  className="pagination-btn"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => p - 1)}
                >
                  Previous
                </button>
                {generatePageNumbers(pageData.page, pageData.totalPages).map(
                  (pageNum) => (
                    <button
                      key={pageNum}
                      className={`pagination-btn ${
                        pageNum === currentPage ? 'pagination-btn-active' : ''
                      }`}
                      onClick={() => setCurrentPage(pageNum)}
                    >
                      {pageNum}
                    </button>
                  )
                )}
                <button
                  className="pagination-btn"
                  disabled={currentPage >= pageData.totalPages}
                  onClick={() => setCurrentPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function generatePageNumbers(current: number, total: number): number[] {
  const pages: number[] = [];
  const start = Math.max(1, current - 2);
  const end = Math.min(total, current + 2);

  for (let i = start; i <= end; i++) {
    pages.push(i);
  }
  return pages;
}
