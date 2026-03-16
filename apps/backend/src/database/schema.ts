import {
  pgTable,
  serial,
  varchar,
  jsonb,
  integer,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';

export const datasets = pgTable('datasets', {
  id: serial('id').primaryKey(),
  filename: varchar('filename', { length: 255 }).notNull(),
  headers: jsonb('headers').$type<string[]>().notNull(),
  identifierColumn: varchar('identifier_column', { length: 255 }).notNull(),
  rowCount: integer('row_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const records = pgTable(
  'records',
  {
    id: serial('id').primaryKey(),
    datasetId: integer('dataset_id')
      .references(() => datasets.id, { onDelete: 'cascade' })
      .notNull(),
    rowIndex: integer('row_index').notNull(),
    data: jsonb('data').$type<Record<string, string>>().notNull(),
    identifier: varchar('identifier', { length: 512 }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    datasetIdIdx: index('records_dataset_id_idx').on(table.datasetId),
    identifierIdx: index('records_identifier_idx').on(table.identifier),
    datasetIdentifierIdx: index('records_dataset_identifier_idx').on(
      table.datasetId,
      table.identifier
    ),
  })
);

export type DatasetInsert = typeof datasets.$inferInsert;
export type DatasetSelect = typeof datasets.$inferSelect;
export type RecordInsert = typeof records.$inferInsert;
export type RecordSelect = typeof records.$inferSelect;
