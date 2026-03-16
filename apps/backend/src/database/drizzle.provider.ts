import { Provider, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
import { runMigrations } from './migration-runner';
import type { DatabaseConfig } from '../config';

export const DRIZZLE_TOKEN = Symbol('DRIZZLE_TOKEN');

export type DrizzleDB = NodePgDatabase<typeof schema>;

export const DrizzleProvider: Provider = {
  provide: DRIZZLE_TOKEN,
  inject: [ConfigService],
  useFactory: async (configService: ConfigService): Promise<DrizzleDB> => {
    const logger = new Logger('DrizzleProvider');
    const dbConfig = configService.get<DatabaseConfig>('database')!;

    const pool = new Pool({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      database: dbConfig.name,
    });

    pool.on('error', (err) => {
      logger.error('Unexpected database pool error', err);
    });

    // Test connection
    try {
      const client = await pool.connect();
      client.release();
      logger.log('Database connection established');
    } catch (err) {
      logger.error('Failed to connect to database', err);
      throw err;
    }

    const db = drizzle(pool, { schema });

    // Run Flyway-style versioned migrations
    await runMigrations(pool);

    logger.log('Database schema synchronized');
    return db;
  },
};
