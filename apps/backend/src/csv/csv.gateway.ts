import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { WsEvents } from '@sciente/shared';

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
  namespace: '/',
})
export class CsvGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(CsvGateway.name);

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage(WsEvents.JOIN_DATASET)
  handleJoinDataset(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { datasetId: number }
  ) {
    const room = `dataset:${data.datasetId}`;
    client.join(room);
    this.logger.log(`Client ${client.id} joined room ${room}`);
    return { event: WsEvents.JOIN_DATASET, data: { joined: true, room } };
  }

  @SubscribeMessage(WsEvents.LEAVE_DATASET)
  handleLeaveDataset(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { datasetId: number }
  ) {
    const room = `dataset:${data.datasetId}`;
    client.leave(room);
    this.logger.log(`Client ${client.id} left room ${room}`);
    return { event: WsEvents.LEAVE_DATASET, data: { left: true, room } };
  }

  emitToDataset(datasetId: number, event: string, data: unknown) {
    const room = `dataset:${datasetId}`;
    this.server.to(room).emit(event, data);
  }

  /** Join a client to a dataset room programmatically (e.g. after upload creates a new dataset) */
  joinRoom(clientId: string, datasetId: number) {
    const socket = this.server.sockets.sockets.get(clientId);
    if (socket) {
      socket.join(`dataset:${datasetId}`);
    }
  }

  emitToAll(event: string, data: unknown) {
    this.server.emit(event, data);
  }
}
