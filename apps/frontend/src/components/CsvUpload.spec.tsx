import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { CsvUpload } from './CsvUpload';
import { api } from '../services/api';

jest.mock('../services/api');

const mockApi = api as jest.Mocked<typeof api>;

describe('CsvUpload', () => {
  const defaultProps = {
    activeDatasetId: null,
    uploadProgress: null,
    onUploadComplete: jest.fn(),
    onDatasetSelect: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockApi.getDatasets.mockResolvedValue([]);
  });

  it('should render upload zone', async () => {
    render(<CsvUpload {...defaultProps} />);
    await waitFor(() => {
      expect(mockApi.getDatasets).toHaveBeenCalled();
    });
    expect(screen.getByText('Click to upload')).toBeInTheDocument();
    expect(screen.getByText(/drag and drop/)).toBeInTheDocument();
  });

  it('should show error for non-CSV files', async () => {
    render(<CsvUpload {...defaultProps} />);

    // Wait for initial dataset load to complete
    await waitFor(() => {
      expect(mockApi.getDatasets).toHaveBeenCalled();
    });

    const input = screen.getByTestId('file-input');
    const file = new File(['content'], 'test.txt', { type: 'text/plain' });

    // Use fireEvent.change because userEvent.upload respects the accept attribute
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByText('Please upload a CSV file')).toBeInTheDocument();
    });
  });

  it('should upload a valid CSV file', async () => {
    const mockResult = {
      datasetId: 1,
      filename: 'test.csv',
      totalRows: 2,
      newRecords: 2,
      conflicts: [],
      headers: ['id', 'name'],
      identifierColumn: 'id',
    };
    mockApi.uploadCsv.mockResolvedValue(mockResult);

    render(<CsvUpload {...defaultProps} />);

    const input = screen.getByTestId('file-input');
    const file = new File(['id,name\n1,John'], 'test.csv', {
      type: 'text/csv',
    });

    await userEvent.upload(input, file);

    await waitFor(() => {
      expect(mockApi.uploadCsv).toHaveBeenCalledWith(file, undefined);
    });
  });

  it('should display datasets list', async () => {
    mockApi.getDatasets.mockResolvedValue([
      {
        id: 1,
        filename: 'test.csv',
        headers: ['id', 'name'],
        identifierColumn: 'id',
        rowCount: 10,
        createdAt: '2025-01-01',
      },
    ]);

    render(<CsvUpload {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('test.csv')).toBeInTheDocument();
    });
  });

  it('should call onDatasetSelect when dataset is clicked', async () => {
    const dataset = {
      id: 1,
      filename: 'test.csv',
      headers: ['id', 'name'],
      identifierColumn: 'id',
      rowCount: 10,
      createdAt: '2025-01-01',
    };
    mockApi.getDatasets.mockResolvedValue([dataset]);

    render(<CsvUpload {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('test.csv')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('test.csv'));
    expect(defaultProps.onDatasetSelect).toHaveBeenCalled();
  });

  it('should show upload progress', async () => {
    render(
      <CsvUpload
        {...defaultProps}
        uploadProgress={{
          datasetId: 1,
          filename: 'test.csv',
          progress: 50,
          totalRows: 100,
          processedRows: 50,
          status: 'processing',
        }}
      />
    );

    await waitFor(() => {
      expect(mockApi.getDatasets).toHaveBeenCalled();
    });
    expect(screen.getByText('50%')).toBeInTheDocument();
  });

  it('should highlight active dataset', async () => {
    mockApi.getDatasets.mockResolvedValue([
      {
        id: 1,
        filename: 'active.csv',
        headers: ['id'],
        identifierColumn: 'id',
        rowCount: 5,
        createdAt: '2025-01-01',
      },
    ]);

    render(<CsvUpload {...defaultProps} activeDatasetId={1} />);

    await waitFor(() => {
      const button = screen.getByText('active.csv').closest('button');
      expect(button?.className).toContain('datasetButtonActive');
    });
  });
});
