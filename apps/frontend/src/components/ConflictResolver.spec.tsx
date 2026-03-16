import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ConflictResolver } from './ConflictResolver';
import { api } from '../services/api';
import type { ConflictRecord } from '@sciente/shared';

jest.mock('../services/api');

const mockApi = api as jest.Mocked<typeof api>;

const mockConflicts: ConflictRecord[] = [
  {
    identifier: '1',
    existingData: { id: '1', name: 'John', email: 'john@old.com' },
    newData: { id: '1', name: 'John Updated', email: 'john@new.com' },
    existingRecordId: 100,
    datasetId: 1,
    differences: [
      { field: 'name', oldValue: 'John', newValue: 'John Updated' },
      { field: 'email', oldValue: 'john@old.com', newValue: 'john@new.com' },
    ],
  },
];

describe('ConflictResolver', () => {
  const defaultProps = {
    conflicts: mockConflicts,
    onResolved: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render nothing when no conflicts', () => {
    const { container } = render(
      <ConflictResolver conflicts={[]} onResolved={jest.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('should display conflict count', () => {
    render(<ConflictResolver {...defaultProps} />);
    expect(screen.getByText('1 Conflict')).toBeInTheDocument();
  });

  it('should display conflict identifier', () => {
    render(<ConflictResolver {...defaultProps} />);
    expect(screen.getByText('Record: 1')).toBeInTheDocument();
  });

  it('should show diff with old and new values', () => {
    render(<ConflictResolver {...defaultProps} />);
    expect(screen.getByText('John')).toBeInTheDocument();
    expect(screen.getByText('John Updated')).toBeInTheDocument();
    expect(screen.getByText('john@old.com')).toBeInTheDocument();
    expect(screen.getByText('john@new.com')).toBeInTheDocument();
  });

  it('should show Keep Existing and Use New buttons', () => {
    render(<ConflictResolver {...defaultProps} />);
    expect(screen.getByText('Keep Existing')).toBeInTheDocument();
    expect(screen.getByText('Use New')).toBeInTheDocument();
  });

  it('should resolve conflict with existing version', async () => {
    mockApi.resolveConflict.mockResolvedValue({ success: true });

    render(<ConflictResolver {...defaultProps} />);

    fireEvent.click(screen.getByText('Keep Existing'));

    await waitFor(() => {
      expect(mockApi.resolveConflict).toHaveBeenCalledWith({
        identifier: '1',
        existingRecordId: 100,
        datasetId: 1,
        keepVersion: 'existing',
        newData: undefined,
      });
    });

    expect(defaultProps.onResolved).toHaveBeenCalledWith({
      identifier: '1',
    });
  });

  it('should resolve conflict with new version', async () => {
    mockApi.resolveConflict.mockResolvedValue({ success: true });

    render(<ConflictResolver {...defaultProps} />);

    fireEvent.click(screen.getByText('Use New'));

    await waitFor(() => {
      expect(mockApi.resolveConflict).toHaveBeenCalledWith({
        identifier: '1',
        existingRecordId: 100,
        datasetId: 1,
        keepVersion: 'new',
        newData: { id: '1', name: 'John Updated', email: 'john@new.com' },
      });
    });
  });

  it('should show field names in diff', () => {
    render(<ConflictResolver {...defaultProps} />);
    expect(screen.getByText('name')).toBeInTheDocument();
    expect(screen.getByText('email')).toBeInTheDocument();
  });

  it('should handle multiple conflicts', () => {
    const multipleConflicts: ConflictRecord[] = [
      ...mockConflicts,
      {
        identifier: '2',
        existingData: { id: '2', name: 'Jane' },
        newData: { id: '2', name: 'Jane Updated' },
        existingRecordId: 101,
        datasetId: 1,
        differences: [
          { field: 'name', oldValue: 'Jane', newValue: 'Jane Updated' },
        ],
      },
    ];

    render(
      <ConflictResolver conflicts={multipleConflicts} onResolved={jest.fn()} />
    );

    expect(screen.getByText('2 Conflicts')).toBeInTheDocument();
    expect(screen.getByText('Record: 1')).toBeInTheDocument();
    expect(screen.getByText('Record: 2')).toBeInTheDocument();
  });
});
