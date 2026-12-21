-- Field attestations, tied to source record, value and series. Existing orders stay intact.
ALTER TABLE pw_systems ADD COLUMN alu_evidence MEDIUMTEXT NULL;
