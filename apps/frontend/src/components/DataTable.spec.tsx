import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DataTable } from './DataTable';
import { api } from '../services/api';

jest.mock('../services/api');

const mockApi = api as jest.Mocked<typeof api>;

describe('DataTable', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should show empty state when no records', async () => {
    mockApi.getRecords.mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 20,
      totalPages: 0,
    });

    render(<DataTable datasetId={null} searchQuery="" />);

    await waitFor(() => {
      expect(
        screen.getByText(/No records to display/)
      ).toBeInTheDocument();
    });
  });

  it('should show search empty state', async () => {
    mockApi.searchRecords.mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 20,
      totalPages: 0,
    });

    render(<DataTable datasetId={null} searchQuery="nonexistent" />);

    await waitFor(() => {
      expect(
        screen.getByText(/No records match your search/)
      ).toBeInTheDocument();
    });
  });

  it('should render table with records', async () => {
    mockApi.getRecords.mockResolvedValue({
      data: [
        {
          id: 1,
          datasetId: 1,
          rowIndex: 0,
          data: { id: '1', name: 'John', email: 'john@test.com' },
          identifier: '1',
        },
        {
          id: 2,
          datasetId: 1,
          rowIndex: 1,
          data: { id: '2', name: 'Jane', email: 'jane@test.com' },
          identifier: '2',
        },
      ],
      total: 2,
      page: 1,
      limit: 20,
      totalPages: 1,
    });

    render(<DataTable datasetId={1} searchQuery="" />);

    await waitFor(() => {
      expect(screen.getByText('John')).toBeInTheDocument();
      expect(screen.getByText('Jane')).toBeInTheDocument();
      expect(screen.getByText('john@test.com')).toBeInTheDocument();
    });
  });

  it('should display column headers from data', async () => {
    mockApi.getRecords.mockResolvedValue({
      data: [
        {
          id: 1,
          datasetId: 1,
          rowIndex: 0,
          data: { id: '1', name: 'John' },
          identifier: '1',
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });

    render(<DataTable datasetId={1} searchQuery="" />);

    await waitFor(() => {
      expect(screen.getByText('id')).toBeInTheDocument();
      expect(screen.getByText('name')).toBeInTheDocument();
    });
  });

  it('should show total count', async () => {
    mockApi.getRecords.mockResolvedValue({
      data: [
        {
          id: 1,
          datasetId: 1,
          rowIndex: 0,
          data: { id: '1', name: 'John' },
          identifier: '1',
        },
      ],
      total: 50,
      page: 1,
      limit: 20,
      totalPages: 3,
    });

    render(<DataTable datasetId={1} searchQuery="" />);

    await waitFor(() => {
      expect(screen.getByText('(50 total)')).toBeInTheDocument();
    });
  });

  it('should show pagination when multiple pages', async () => {
    mockApi.getRecords.mockResolvedValue({
      data: [
        {
          id: 1,
          datasetId: 1,
          rowIndex: 0,
          data: { id: '1', name: 'John' },
          identifier: '1',
        },
      ],
      total: 50,
      page: 1,
      limit: 20,
      totalPages: 3,
    });

    render(<DataTable datasetId={1} searchQuery="" />);

    await waitFor(() => {
      expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
      expect(screen.getByText('Next')).toBeInTheDocument();
      expect(screen.getByText('Previous')).toBeInTheDocument();
    });
  });

  it('should disable Previous button on first page', async () => {
    mockApi.getRecords.mockResolvedValue({
      data: [
        {
          id: 1,
          datasetId: 1,
          rowIndex: 0,
          data: { id: '1' },
          identifier: '1',
        },
      ],
      total: 50,
      page: 1,
      limit: 20,
      totalPages: 3,
    });

    render(<DataTable datasetId={1} searchQuery="" />);

    await waitFor(() => {
      const prevBtn = screen.getByText('Previous');
      expect(prevBtn).toBeDisabled();
    });
  });

  it('should handle API errors', async () => {
    mockApi.getRecords.mockRejectedValue(new Error('Network error'));

    render(<DataTable datasetId={1} searchQuery="" />);

    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });

  it('should use search API when query is provided', async () => {
    mockApi.searchRecords.mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 20,
      totalPages: 0,
    });

    render(<DataTable datasetId={1} searchQuery="test" />);

    await waitFor(() => {
      expect(mockApi.searchRecords).toHaveBeenCalledWith({
        query: 'test',
        datasetId: 1,
        page: 1,
        limit: 20,
      });
    });
  });
});
