'use client';

import { useState } from 'react';
import { api } from '../services/api';
import type { ConflictRecord, FieldDiff } from '@sciente/shared';
import styles from './ConflictResolver.module.scss';

interface ConflictResolverProps {
  conflicts: ConflictRecord[];
  onResolved: (data: { identifier: string }) => void;
}

export function ConflictResolver({
  conflicts,
  onResolved,
}: ConflictResolverProps) {
  const [resolvingIds, setResolvingIds] = useState<Set<string>>(new Set());

  const handleResolve = async (
    conflict: ConflictRecord,
    keepVersion: 'existing' | 'new'
  ) => {
    setResolvingIds((prev) => new Set(prev).add(conflict.identifier));

    try {
      await api.resolveConflict({
        identifier: conflict.identifier,
        existingRecordId: conflict.existingRecordId,
        datasetId: conflict.datasetId,
        keepVersion,
        newData: keepVersion === 'new' ? conflict.newData : undefined,
      });
      onResolved({ identifier: conflict.identifier });
    } catch (err: any) {
      console.error('Failed to resolve conflict:', err);
    } finally {
      setResolvingIds((prev) => {
        const next = new Set(prev);
        next.delete(conflict.identifier);
        return next;
      });
    }
  };

  if (conflicts.length === 0) return null;

  return (
    <div className={styles.conflictPanel}>
      <div className={styles.headerRow}>
        <span className="badge-yellow">
          {conflicts.length} Conflict{conflicts.length !== 1 ? 's' : ''}
        </span>
        <h2 className={styles.title}>Conflicting Records</h2>
      </div>

      <p className={styles.description}>
        The uploaded CSV contains records that already exist with different
        values. Choose which version to keep for each conflict.
      </p>

      <div className={styles.conflictList} data-testid="conflict-list">
        {conflicts.map((conflict) => (
          <div
            key={conflict.identifier}
            className={`conflict-highlight ${styles.conflictItem}`}
          >
            <div className={styles.conflictHeader}>
              <span className={styles.recordLabel}>
                Record: {conflict.identifier}
              </span>
              <div className={styles.actionButtons}>
                <button
                  className={`btn-secondary ${styles.btnSmall}`}
                  disabled={resolvingIds.has(conflict.identifier)}
                  onClick={() => handleResolve(conflict, 'existing')}
                >
                  Keep Existing
                </button>
                <button
                  className={`btn-primary ${styles.btnSmall}`}
                  disabled={resolvingIds.has(conflict.identifier)}
                  onClick={() => handleResolve(conflict, 'new')}
                >
                  Use New
                </button>
              </div>
            </div>

            <DiffView differences={conflict.differences} />
          </div>
        ))}
      </div>
    </div>
  );
}

function DiffView({ differences }: { differences: FieldDiff[] }) {
  return (
    <div className={styles.diffList}>
      {differences.map((diff) => (
        <div key={diff.field} className={styles.diffEntry}>
          <div className="diff-field">{diff.field}</div>
          <div className={styles.diffGrid}>
            <div className="diff-removed">
              <span className={styles.oldLabel}>Old: </span>
              {diff.oldValue || <em className={styles.emptyValue}>empty</em>}
            </div>
            <div className="diff-added">
              <span className={styles.newLabel}>New: </span>
              {diff.newValue || <em className={styles.emptyValue}>empty</em>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
