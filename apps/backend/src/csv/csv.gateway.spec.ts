import { Test, TestingModule } from '@nestjs/testing';
import { CsvGateway } from './csv.gateway';
import { WsEvents } from '@sciente/shared';

describe('CsvGateway', () => {
  let gateway: CsvGateway;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CsvGateway],
    }).compile();

    gateway = module.get<CsvGateway>(CsvGateway);

    // Mock the server
    gateway.server = {
      to: jest.fn().mockReturnValue({ emit: jest.fn() }),
      emit: jest.fn(),
    } as any;
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });

  describe('handleConnection', () => {
    it('should log client connection', () => {
      const mockClient = { id: 'test-client-1' } as any;
      expect(() => gateway.handleConnection(mockClient)).not.toThrow();
    });
  });

  describe('handleDisconnect', () => {
    it('should log client disconnection', () => {
      const mockClient = { id: 'test-client-1' } as any;
      expect(() => gateway.handleDisconnect(mockClient)).not.toThrow();
    });
  });

  describe('handleJoinDataset', () => {
    it('should join a dataset room', () => {
      const mockClient = {
        id: 'test-client-1',
        join: jest.fn(),
      } as any;

      const result = gateway.handleJoinDataset(mockClient, { datasetId: 1 });

      expect(mockClient.join).toHaveBeenCalledWith('dataset:1');
      expect(result).toEqual({
        event: WsEvents.JOIN_DATASET,
        data: { joined: true, room: 'dataset:1' },
      });
    });
  });

  describe('handleLeaveDataset', () => {
    it('should leave a dataset room', () => {
      const mockClient = {
        id: 'test-client-1',
        leave: jest.fn(),
      } as any;

      const result = gateway.handleLeaveDataset(mockClient, { datasetId: 1 });

      expect(mockClient.leave).toHaveBeenCalledWith('dataset:1');
      expect(result).toEqual({
        event: WsEvents.LEAVE_DATASET,
        data: { left: true, room: 'dataset:1' },
      });
    });
  });

  describe('emitToDataset', () => {
    it('should emit event to dataset room and globally', () => {
      const data = { test: 'data' };
      gateway.emitToDataset(1, 'test:event', data);

      expect(gateway.server.to).toHaveBeenCalledWith('dataset:1');
      expect(gateway.server.emit).toHaveBeenCalledWith('test:event', data);
    });
  });

  describe('emitToAll', () => {
    it('should emit event to all connected clients', () => {
      const data = { test: 'data' };
      gateway.emitToAll('test:event', data);

      expect(gateway.server.emit).toHaveBeenCalledWith('test:event', data);
    });
  });
});
