import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { CsvController } from './csv.controller';
import { CsvService } from './csv.service';
import { CsvGateway } from './csv.gateway';

describe('CsvController', () => {
  let controller: CsvController;
  let csvService: CsvService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CsvController],
      providers: [
        {
          provide: CsvService,
          useValue: {
            processCsv: jest.fn(),
            getDatasets: jest.fn(),
            getDataset: jest.fn(),
            deleteDataset: jest.fn(),
            getRecords: jest.fn(),
            searchRecords: jest.fn(),
            resolveConflict: jest.fn(),
          },
        },
        {
          provide: CsvGateway,
          useValue: {
            emitToDataset: jest.fn(),
            emitToAll: jest.fn(),
            server: { to: jest.fn().mockReturnThis(), emit: jest.fn() },
          },
        },
      ],
    }).compile();

    controller = module.get<CsvController>(CsvController);
    csvService = module.get<CsvService>(CsvService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('uploadCsv', () => {
    it('should throw BadRequestException when no file uploaded', async () => {
      const mockReq = { file: jest.fn().mockResolvedValue(null) } as any;
      await expect(controller.uploadCsv(mockReq)).rejects.toThrow(
        BadRequestException
      );
    });

    it('should throw BadRequestException for non-CSV file', async () => {
      const mockReq = {
        file: jest.fn().mockResolvedValue({
          filename: 'test.txt',
          toBuffer: jest.fn(),
          fields: {},
        }),
      } as any;
      await expect(controller.uploadCsv(mockReq)).rejects.toThrow(
        'Only CSV files are allowed'
      );
    });

    it('should throw BadRequestException for empty CSV', async () => {
      const mockReq = {
        file: jest.fn().mockResolvedValue({
          filename: 'test.csv',
          toBuffer: jest.fn().mockResolvedValue(Buffer.from('')),
          fields: {},
        }),
      } as any;
      await expect(controller.uploadCsv(mockReq)).rejects.toThrow(
        'CSV file is empty'
      );
    });

    it('should process valid CSV file', async () => {
      const csvContent = 'id,name\n1,John\n2,Jane';
      const mockResult = {
        datasetId: 1,
        filename: 'test.csv',
        totalRows: 2,
        newRecords: 2,
        conflicts: [],
        headers: ['id', 'name'],
      };

      (csvService.processCsv as jest.Mock).mockResolvedValue(mockResult);

      const mockReq = {
        file: jest.fn().mockResolvedValue({
          filename: 'test.csv',
          toBuffer: jest.fn().mockResolvedValue(Buffer.from(csvContent)),
          fields: {},
        }),
      } as any;

      const result = await controller.uploadCsv(mockReq);
      expect(result).toEqual(mockResult);
    });
  });

  describe('getDatasets', () => {
    it('should return datasets', async () => {
      const datasets = [{ id: 1, filename: 'test.csv' }];
      (csvService.getDatasets as jest.Mock).mockResolvedValue(datasets);

      const result = await controller.getDatasets();
      expect(result).toEqual(datasets);
    });
  });

  describe('getRecords', () => {
    it('should return paginated records', async () => {
      const paginatedResult = {
        data: [{ id: 1 }],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      };
      (csvService.getRecords as jest.Mock).mockResolvedValue(paginatedResult);

      const result = await controller.getRecords('1', '1', '20');
      expect(result).toEqual(paginatedResult);
      expect(csvService.getRecords).toHaveBeenCalledWith(1, 1, 20);
    });

    it('should use default pagination values', async () => {
      (csvService.getRecords as jest.Mock).mockResolvedValue({
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      });

      await controller.getRecords(undefined, undefined, undefined);
      expect(csvService.getRecords).toHaveBeenCalledWith(undefined, 1, 20);
    });

    it('should cap limit at 100', async () => {
      (csvService.getRecords as jest.Mock).mockResolvedValue({
        data: [],
        total: 0,
        page: 1,
        limit: 100,
        totalPages: 0,
      });

      await controller.getRecords('1', '1', '500');
      expect(csvService.getRecords).toHaveBeenCalledWith(1, 1, 100);
    });
  });

  describe('searchRecords', () => {
    it('should throw BadRequestException for empty query', async () => {
      await expect(
        controller.searchRecords('', undefined, undefined, undefined)
      ).rejects.toThrow('Search query is required');
    });

    it('should return search results', async () => {
      const searchResult = {
        data: [{ id: 1, data: { name: 'John' } }],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      };
      (csvService.searchRecords as jest.Mock).mockResolvedValue(searchResult);

      const result = await controller.searchRecords(
        'John',
        '1',
        '1',
        '20'
      );
      expect(result).toEqual(searchResult);
    });
  });

  describe('resolveConflict', () => {
    it('should resolve a conflict', async () => {
      const resolution = {
        identifier: '1',
        existingRecordId: 100,
        datasetId: 1,
        keepVersion: 'existing' as const,
      };

      (csvService.resolveConflict as jest.Mock).mockResolvedValue({
        success: true,
        resolution,
      });

      const mockReq = { body: resolution } as any;
      const result = await controller.resolveConflict(mockReq);
      expect(result.success).toBe(true);
    });

    it('should throw BadRequestException for invalid keepVersion', async () => {
      const mockReq = {
        body: {
          identifier: '1',
          existingRecordId: 100,
          datasetId: 1,
          keepVersion: 'invalid',
        },
      } as any;

      await expect(controller.resolveConflict(mockReq)).rejects.toThrow(
        BadRequestException
      );
    });
  });

  describe('deleteDataset', () => {
    it('should delete a dataset', async () => {
      (csvService.deleteDataset as jest.Mock).mockResolvedValue(undefined);

      const result = await controller.deleteDataset(1);
      expect(result).toEqual({ success: true });
    });
  });
});
