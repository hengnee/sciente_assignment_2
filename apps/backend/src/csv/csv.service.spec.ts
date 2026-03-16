import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { CsvService } from './csv.service';
import { CsvGateway } from './csv.gateway';
import { DRIZZLE_TOKEN } from '../database/drizzle.provider';

describe('CsvService', () => {
  let service: CsvService;
  let mockDb: any;
  let mockCache: any;
  let mockGateway: CsvGateway;

  const createMockQuery = (returnValue: any = []) => {
    const query: any = {
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      offset: jest.fn().mockReturnThis(),
      values: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      returning: jest.fn().mockResolvedValue(returnValue),
    };
    // Make the query itself thenable (promise-like) so it resolves when awaited
    query.then = (resolve: any) => resolve(returnValue);
    return query;
  };

  beforeEach(async () => {
    mockDb = {
      select: jest.fn().mockReturnValue(createMockQuery()),
      insert: jest.fn().mockReturnValue(createMockQuery()),
      update: jest.fn().mockReturnValue(createMockQuery()),
      delete: jest.fn().mockReturnValue(createMockQuery()),
    };

    mockCache = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      reset: jest.fn().mockResolvedValue(undefined),
    };

    mockGateway = {
      emitToDataset: jest.fn(),
      emitToAll: jest.fn(),
      server: { to: jest.fn().mockReturnThis(), emit: jest.fn() },
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CsvService,
        { provide: DRIZZLE_TOKEN, useValue: mockDb },
        { provide: CACHE_MANAGER, useValue: mockCache },
      ],
    }).compile();

    service = module.get<CsvService>(CsvService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('processCsv', () => {
    it('should parse CSV and create a new dataset', async () => {
      const csvContent = 'id,name,email\n1,John,john@test.com\n2,Jane,jane@test.com';
      const filename = 'test.csv';

      // Mock dataset creation
      mockDb.insert.mockReturnValue({
        values: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([{ id: 1 }]),
        }),
      });

      // Mock select for existing records (empty) and count
      mockDb.select.mockImplementation(() => {
        const q = createMockQuery([]);
        q.from = jest.fn().mockImplementation(() => {
          return {
            where: jest.fn().mockImplementation(() => {
              return {
                limit: jest.fn().mockResolvedValue([]),
                orderBy: jest.fn().mockReturnThis(),
                offset: jest.fn().mockResolvedValue([]),
                then: (resolve: any) => resolve([]),
              };
            }),
            orderBy: jest.fn().mockReturnThis(),
            then: (resolve: any) => resolve([]),
          };
        });
        return q;
      });

      // For count query
      const countResult = [{ count: 2 }];

      // Override specific calls
      let selectCallCount = 0;
      mockDb.select.mockImplementation(() => {
        selectCallCount++;
        const q: any = {
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              limit: jest.fn().mockResolvedValue([]),
              orderBy: jest.fn().mockReturnThis(),
              then: (resolve: any) => {
                // First select: existing records (empty), Second: count
                if (selectCallCount <= 1) resolve([]);
                else resolve(countResult);
              },
            }),
            then: (resolve: any) => resolve([]),
          }),
        };
        return q;
      });

      let insertCallCount = 0;
      mockDb.insert.mockImplementation(() => {
        insertCallCount++;
        return {
          values: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue(
              insertCallCount === 1 ? [{ id: 1 }] : []
            ),
            then: (resolve: any) => resolve([]),
          }),
        };
      });

      mockDb.update.mockReturnValue({
        set: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue([]),
        }),
      });

      const result = await service.processCsv(
        csvContent,
        filename,
        mockGateway
      );

      expect(result).toHaveProperty('datasetId');
      expect(result).toHaveProperty('filename', filename);
      expect(result).toHaveProperty('headers');
      expect(result.headers).toContain('id');
      expect(result.headers).toContain('name');
      expect(result.headers).toContain('email');
      expect(mockGateway.emitToDataset).toHaveBeenCalled();
    });

    it('should throw error for empty CSV', async () => {
      await expect(
        service.processCsv('', 'empty.csv', mockGateway)
      ).rejects.toThrow();
    });

    it('should throw error for CSV with only headers', async () => {
      await expect(
        service.processCsv('id,name,email\n', 'headers-only.csv', mockGateway)
      ).rejects.toThrow('CSV file contains no data rows');
    });

    it('should detect conflicts when uploading to existing dataset', async () => {
      const csvContent = 'id,name,email\n1,John Updated,john.new@test.com';

      // Mock existing dataset lookup
      let selectCallCount = 0;
      mockDb.select.mockImplementation(() => {
        selectCallCount++;
        const q: any = {
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              limit: jest.fn().mockImplementation(() => {
                if (selectCallCount === 1) {
                  // Dataset exists
                  return Promise.resolve([{ id: 1, filename: 'test.csv', headers: ['id', 'name', 'email'], identifierColumn: 'id' }]);
                }
                return Promise.resolve([]);
              }),
              then: (resolve: any) => {
                if (selectCallCount === 1) {
                  resolve([{ id: 1, filename: 'test.csv', headers: ['id', 'name', 'email'], identifierColumn: 'id' }]);
                } else if (selectCallCount === 2) {
                  // Existing records
                  resolve([{ id: 100, datasetId: 1, rowIndex: 0, data: { id: '1', name: 'John', email: 'john@test.com' }, identifier: '1' }]);
                } else {
                  resolve([{ count: 1 }]);
                }
              },
            }),
            then: (resolve: any) => {
              if (selectCallCount === 2) {
                resolve([{ id: 100, datasetId: 1, rowIndex: 0, data: { id: '1', name: 'John', email: 'john@test.com' }, identifier: '1' }]);
              } else {
                resolve([]);
              }
            },
          }),
        };
        return q;
      });

      mockDb.update.mockReturnValue({
        set: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue([]),
        }),
      });

      const result = await service.processCsv(
        csvContent,
        'test.csv',
        mockGateway,
        'id',
        1
      );

      expect(result.conflicts).toBeDefined();
      expect(result.conflicts.length).toBe(1);
      expect(result.conflicts[0].identifier).toBe('1');
      expect(result.conflicts[0].differences.length).toBeGreaterThan(0);
    });
  });

  describe('getDatasets', () => {
    it('should return datasets', async () => {
      const datasets = [
        { id: 1, filename: 'test.csv', headers: ['id', 'name'], rowCount: 10 },
      ];

      mockDb.select.mockReturnValue({
        from: jest.fn().mockReturnValue({
          orderBy: jest.fn().mockResolvedValue(datasets),
        }),
      });

      const result = await service.getDatasets();
      expect(result).toEqual(datasets);
    });
  });

  describe('getDataset', () => {
    it('should return a single dataset', async () => {
      const dataset = { id: 1, filename: 'test.csv', headers: ['id', 'name'] };

      mockDb.select.mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([dataset]),
          }),
        }),
      });

      const result = await service.getDataset(1);
      expect(result).toEqual(dataset);
    });

    it('should throw NotFoundException for non-existent dataset', async () => {
      mockDb.select.mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([]),
          }),
        }),
      });

      await expect(service.getDataset(999)).rejects.toThrow('Dataset 999 not found');
    });
  });

  describe('resolveConflict', () => {
    it('should resolve conflict keeping existing version', async () => {
      const existingRecord = {
        id: 100,
        data: { id: '1', name: 'John', email: 'john@test.com' },
      };

      mockDb.select.mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([existingRecord]),
          }),
        }),
      });

      const result = await service.resolveConflict(
        {
          identifier: '1',
          existingRecordId: 100,
          datasetId: 1,
          keepVersion: 'existing',
        },
        mockGateway
      );

      expect(result.success).toBe(true);
      expect(mockGateway.emitToDataset).toHaveBeenCalled();
    });

    it('should resolve conflict keeping new version', async () => {
      const existingRecord = {
        id: 100,
        data: { id: '1', name: 'John', email: 'john@test.com' },
      };

      mockDb.select.mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([existingRecord]),
          }),
        }),
      });

      mockDb.update.mockReturnValue({
        set: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue([]),
        }),
      });

      const newData = { id: '1', name: 'John Updated', email: 'new@test.com' };
      const result = await service.resolveConflict(
        {
          identifier: '1',
          existingRecordId: 100,
          datasetId: 1,
          keepVersion: 'new',
          newData,
        },
        mockGateway
      );

      expect(result.success).toBe(true);
    });

    it('should throw NotFoundException for non-existent record', async () => {
      mockDb.select.mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([]),
          }),
        }),
      });

      await expect(
        service.resolveConflict(
          {
            identifier: '1',
            existingRecordId: 999,
            datasetId: 1,
            keepVersion: 'existing',
          },
          mockGateway
        )
      ).rejects.toThrow('Record not found');
    });
  });

  describe('getRecords', () => {
    it('should return paginated records', async () => {
      const records = [
        { id: 1, datasetId: 1, data: { id: '1', name: 'John' } },
        { id: 2, datasetId: 1, data: { id: '2', name: 'Jane' } },
      ];

      mockDb.select.mockImplementation(() => ({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            orderBy: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                offset: jest.fn().mockResolvedValue(records),
              }),
            }),
          }),
        }),
      }));

      // Override for count
      let callCount = 0;
      mockDb.select.mockImplementation(() => {
        callCount++;
        return {
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              orderBy: jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                  offset: jest.fn().mockResolvedValue(records),
                }),
              }),
              then: (resolve: any) => resolve([{ count: 2 }]),
            }),
          }),
        };
      });

      const result = await service.getRecords(1, 1, 20);
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('total');
      expect(result).toHaveProperty('page', 1);
      expect(result).toHaveProperty('limit', 20);
    });

    it('should use cache when available', async () => {
      const cachedData = {
        data: [{ id: 1 }],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      };

      mockCache.get.mockResolvedValue(JSON.stringify(cachedData));

      const result = await service.getRecords(1, 1, 20);
      expect(result).toEqual(cachedData);
      expect(mockDb.select).not.toHaveBeenCalled();
    });
  });
});
