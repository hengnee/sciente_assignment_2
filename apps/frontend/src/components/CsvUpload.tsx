'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { ArrowUpTrayIcon } from '@heroicons/react/24/outline';
import { api } from '../services/api';
import type { UploadProgress, Dataset, ConflictRecord } from '@sciente/shared';
import styles from './CsvUpload.module.scss';

interface CsvUploadProps {
  activeDatasetId: number | null;
  uploadProgress: UploadProgress | null;
  refreshTrigger: number;
  onUploadComplete: (result: {
    datasetId: number;
    conflicts: ConflictRecord[];
  }) => void;
  onDatasetSelect: (dataset: Dataset) => void;
}

export function CsvUpload({
  activeDatasetId,
  uploadProgress,
  refreshTrigger,
  onUploadComplete,
  onDatasetSelect,
}: CsvUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDatasets = useCallback(async () => {
    try {
      const result = await api.getDatasets();
      setDatasets(result as unknown as Dataset[]);
    } catch {
      // silently fail on dataset load
    }
  }, []);

  useEffect(() => {
    loadDatasets();
  }, [loadDatasets, refreshTrigger]);

  const handleUpload = useCallback(
    async (file: File) => {
      if (!file.name.endsWith('.csv')) {
        setError('Please upload a CSV file');
        return;
      }

      setError(null);
      setIsUploading(true);

      try {
        const result = await api.uploadCsv(
          file,
          activeDatasetId ?? undefined
        );
        onUploadComplete({
          datasetId: result.datasetId,
          conflicts: result.conflicts,
        });
        await loadDatasets();
      } catch (err: any) {
        setError(err.message || 'Upload failed');
      } finally {
        setIsUploading(false);
      }
    },
    [activeDatasetId, onUploadComplete, loadDatasets]
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleUpload(file);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [handleUpload]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleUpload(file);
    },
    [handleUpload]
  );

  const progress = uploadProgress?.progress ?? 0;
  const statusLabel = uploadProgress?.status ?? '';

  return (
    <div className={styles.wrapper}>
      <div className={styles.gridLayout}>
        {/* Upload Zone */}
        <div className={styles.uploadColumn}>
          <div className="card">
            <h2 className={styles.sectionTitle}>Upload CSV</h2>
            <div
              className={`upload-zone ${isDragging ? 'upload-zone-active' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  fileInputRef.current?.click();
                }
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className={styles.hiddenInput}
                data-testid="file-input"
              />
              <div className={styles.uploadContent}>
                <ArrowUpTrayIcon className={styles.uploadIcon} />
                <p className={styles.uploadText}>
                  <span className={styles.uploadHighlight}>
                    Click to upload
                  </span>{' '}
                  or drag and drop
                </p>
                <p className={styles.uploadHint}>CSV files only (max 50MB)</p>
              </div>
            </div>

            {/* Progress */}
            {(isUploading || uploadProgress) && (
              <div className={styles.progressSection}>
                <div className={styles.progressHeader}>
                  <span className={styles.progressLabel}>
                    {statusLabel === 'complete'
                      ? 'Upload complete'
                      : statusLabel === 'detecting_conflicts'
                        ? 'Detecting conflicts...'
                        : `Uploading... ${progress}%`}
                  </span>
                  <span className={styles.progressPercent}>{progress}%</span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                {uploadProgress?.message && (
                  <p className={styles.progressMessage}>
                    {uploadProgress.message}
                  </p>
                )}
              </div>
            )}

            {error && (
              <div className={styles.errorBox}>
                {error}
              </div>
            )}
          </div>
        </div>

        {/* Dataset List */}
        <div>
          <div className="card">
            <h2 className={styles.sectionTitle}>Datasets</h2>
            {datasets.length === 0 ? (
              <p className={styles.emptyState}>No datasets uploaded yet</p>
            ) : (
              <ul className={styles.datasetList} data-testid="dataset-list">
                {datasets.map((ds) => (
                  <li key={ds.id}>
                    <button
                      onClick={() => onDatasetSelect(ds)}
                      className={`${styles.datasetButton} ${
                        activeDatasetId === ds.id
                          ? styles.datasetButtonActive
                          : styles.datasetButtonInactive
                      }`}
                    >
                      <div className={styles.datasetName}>
                        {ds.filename}
                      </div>
                      <div className={styles.datasetMeta}>
                        {ds.rowCount} rows &middot; ID: {ds.identifierColumn}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
