'use client';

import { useState, useCallback, useRef } from 'react';
import { CsvUpload } from '../components/CsvUpload';
import { DataTable } from '../components/DataTable';
import { SearchBar } from '../components/SearchBar';
import { ConflictResolver } from '../components/ConflictResolver';
import { useWebSocket } from '../hooks/useWebSocket';
import type { ConflictRecord, UploadProgress, Dataset } from '@sciente/shared';
import styles from './page.module.scss';

export default function HomePage() {
  const [activeDatasetId, setActiveDatasetId] = useState<number | null>(null);
  const [conflicts, setConflicts] = useState<ConflictRecord[]>([]);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  // Debounce refreshKey to avoid cascading remounts from multiple rapid events
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRefresh = useCallback(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => {
      setRefreshKey((k) => k + 1);
    }, 100);
  }, []);

  // Track identifiers we resolved locally to avoid double-processing
  const locallyResolved = useRef<Set<string>>(new Set());

  const handleConflicts = useCallback((data: ConflictRecord[]) => {
    setConflicts((prev) => {
      const identifiers = new Set(data.map((c) => c.identifier));
      const filtered = prev.filter((c) => !identifiers.has(c.identifier));
      return [...filtered, ...data];
    });
  }, []);

  const handleProgress = useCallback((data: UploadProgress) => {
    setUploadProgress(data);
    if (data.status === 'complete') {
      scheduleRefresh();
    }
  }, [scheduleRefresh]);

  const handleDatasetUpdated = useCallback(() => {
    scheduleRefresh();
  }, [scheduleRefresh]);

  // WebSocket handler for conflict resolved (from any client including self)
  const handleWsConflictResolved = useCallback(
    (data: { identifier: string }) => {
      // If we resolved it locally, skip — already handled
      if (locallyResolved.current.has(data.identifier)) {
        locallyResolved.current.delete(data.identifier);
        return;
      }
      // Remote resolution — update state
      setConflicts((prev) =>
        prev.filter((c) => c.identifier !== data.identifier)
      );
      scheduleRefresh();
    },
    [scheduleRefresh]
  );

  // Local callback when user clicks resolve in ConflictResolver
  const handleLocalConflictResolved = useCallback(
    (data: { identifier: string }) => {
      locallyResolved.current.add(data.identifier);
      setConflicts((prev) =>
        prev.filter((c) => c.identifier !== data.identifier)
      );
      scheduleRefresh();
    },
    [scheduleRefresh]
  );

  useWebSocket({
    datasetId: activeDatasetId,
    onConflictsDetected: handleConflicts,
    onUploadProgress: handleProgress,
    onDatasetUpdated: handleDatasetUpdated,
    onConflictResolved: handleWsConflictResolved,
  });

  const handleUploadComplete = useCallback(
    (result: { datasetId: number; conflicts: ConflictRecord[] }) => {
      setActiveDatasetId(result.datasetId);
      if (result.conflicts.length > 0) {
        setConflicts(result.conflicts);
      }
      scheduleRefresh();
    },
    [scheduleRefresh]
  );

  const handleDatasetSelect = useCallback((dataset: Dataset) => {
    setActiveDatasetId(dataset.id);
    setConflicts([]);
    setSearchQuery('');
  }, []);

  return (
    <div className={styles.pageContainer}>
      {/* Upload Section */}
      <CsvUpload
        activeDatasetId={activeDatasetId}
        uploadProgress={uploadProgress}
        refreshTrigger={refreshKey}
        onUploadComplete={handleUploadComplete}
        onDatasetSelect={handleDatasetSelect}
      />

      {/* Conflicts Section */}
      {conflicts.length > 0 && (
        <ConflictResolver
          conflicts={conflicts}
          onResolved={handleLocalConflictResolved}
        />
      )}

      {/* Search Section */}
      <SearchBar
        value={searchQuery}
        onChange={setSearchQuery}
      />

      {/* Data Table Section */}
      <DataTable
        key={refreshKey}
        datasetId={activeDatasetId}
        searchQuery={searchQuery}
      />
    </div>
  );
}
