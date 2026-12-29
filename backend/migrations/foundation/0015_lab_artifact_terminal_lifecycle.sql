-- Revocation is terminal, including for direct runtime-role writes.
-- Existing tombstones predate revocation timestamps; their age is unknown.
ALTER TABLE lab_private_artifacts ADD COLUMN revoked_at timestamptz;

CREATE FUNCTION neumae_lab_artifact_lifecycle() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
    IF OLD.state IN ('verified','failed','revoked')
        AND (NEW.uploaded_bytes,NEW.next_chunk) IS DISTINCT FROM
            (OLD.uploaded_bytes,OLD.next_chunk) THEN
        RAISE EXCEPTION 'terminal artifact progress is immutable' USING ERRCODE='42501';
    END IF;
    IF NOT (
        (OLD.state='uploading' AND NEW.state IN ('uploading','verifying','revoked')) OR
        (OLD.state='verifying' AND NEW.state IN ('verifying','uploading','verified','failed','revoked')) OR
        (OLD.state IN ('verified','failed') AND NEW.state IN (OLD.state,'revoked')) OR
        (OLD.state='revoked' AND NEW.state='revoked')
    ) THEN
        RAISE EXCEPTION 'invalid artifact lifecycle transition' USING ERRCODE='42501';
    END IF;
    IF NEW.state='revoked' THEN
        NEW.revoked_at := COALESCE(OLD.revoked_at,clock_timestamp());
    ELSE
        NEW.revoked_at := NULL;
    END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION neumae_lab_artifact_lifecycle() FROM PUBLIC,neumae_runtime;
CREATE TRIGGER lab_artifact_terminal_lifecycle BEFORE UPDATE ON lab_private_artifacts
FOR EACH ROW EXECUTE FUNCTION neumae_lab_artifact_lifecycle();
-- Reservation release remains prohibited until physical deletion (including
-- orphaned objects, retained versions and backups) has been verified.
