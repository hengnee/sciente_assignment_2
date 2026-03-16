import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheModule as NestCacheModule } from '@nestjs/cache-manager';
import { redisStore } from 'cache-manager-ioredis-yet';
import type { RedisConfig } from '../config';

@Global()
@Module({
  imports: [
    NestCacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const redis = configService.get<RedisConfig>('redis')!;
        return {
          store: await redisStore({
            host: redis.host,
            port: redis.port,
            ttl: 60000, // 60 seconds default TTL
          }),
        };
      },
    }),
  ],
  exports: [NestCacheModule],
})
export class CacheConfigModule { }
