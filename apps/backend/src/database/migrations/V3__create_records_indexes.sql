CREATE INDEX IF NOT EXISTS records_dataset_id_idx ON records(dataset_id);
CREATE INDEX IF NOT EXISTS records_identifier_idx ON records(identifier);
CREATE INDEX IF NOT EXISTS records_dataset_identifier_idx ON records(dataset_id, identifier);
