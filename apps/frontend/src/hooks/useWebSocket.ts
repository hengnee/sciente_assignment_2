import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { WsEvents, ConflictRecord, UploadProgress } from '@sciente/shared';

const WS_URL = process.env['NEXT_PUBLIC_WS_URL'] || 'http://localhost:3001';

interface UseWebSocketOptions {
  datasetId: number | null;
  onConflictsDetected?: (conflicts: ConflictRecord[]) => void;
  onUploadProgress?: (progress: UploadProgress) => void;
  onDatasetUpdated?: (data: any) => void;
  onConflictResolved?: (data: { identifier: string }) => void;
  onRecordUpdated?: (data: any) => void;
}

export function useWebSocket(options: UseWebSocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const prevDatasetIdRef = useRef<number | null>(null);

  const {
    datasetId,
    onConflictsDetected,
    onUploadProgress,
    onDatasetUpdated,
    onConflictResolved,
    onRecordUpdated,
  } = options;

  // Store callbacks in refs to avoid reconnection on callback change
  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  useEffect(() => {
    const socket = io(WS_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('WebSocket connected:', socket.id);
      // Join dataset room if we have an active dataset
      if (datasetId) {
        socket.emit(WsEvents.JOIN_DATASET, { datasetId });
      }
    });

    socket.on(WsEvents.UPLOAD_PROGRESS, (data: UploadProgress) => {
      callbacksRef.current.onUploadProgress?.(data);
    });

    socket.on(WsEvents.CONFLICTS_DETECTED, (data: ConflictRecord[]) => {
      callbacksRef.current.onConflictsDetected?.(data);
    });

    socket.on(WsEvents.CONFLICT_RESOLVED, (data: { identifier: string }) => {
      callbacksRef.current.onConflictResolved?.(data);
    });

    socket.on(WsEvents.DATASET_UPDATED, (data: any) => {
      callbacksRef.current.onDatasetUpdated?.(data);
    });

    socket.on(WsEvents.RECORD_UPDATED, (data: any) => {
      callbacksRef.current.onRecordUpdated?.(data);
    });

    socket.on('disconnect', () => {
      console.log('WebSocket disconnected');
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
    // We intentionally only run this on mount/unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle dataset room changes
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket?.connected) return;

    if (prevDatasetIdRef.current && prevDatasetIdRef.current !== datasetId) {
      socket.emit(WsEvents.LEAVE_DATASET, {
        datasetId: prevDatasetIdRef.current,
      });
    }

    if (datasetId) {
      socket.emit(WsEvents.JOIN_DATASET, { datasetId });
    }

    prevDatasetIdRef.current = datasetId;
  }, [datasetId]);

  return socketRef;
}
