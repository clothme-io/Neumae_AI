CREATE TABLE neumae_platform_meta (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    service text NOT NULL CHECK (service = 'foundation')
);
INSERT INTO neumae_platform_meta (service) VALUES ('foundation');
REVOKE ALL ON neumae_platform_meta FROM PUBLIC;
GRANT SELECT ON neumae_platform_meta TO neumae_runtime;
