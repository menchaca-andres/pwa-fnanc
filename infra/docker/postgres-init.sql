-- Inicializacion local de roles con privilegios minimos para FNANC.
-- Las migraciones se ejecutan con el usuario dueno (postgres en local).

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fnanc_api') THEN
    CREATE ROLE fnanc_api LOGIN PASSWORD 'fnanc_api_local';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fnanc_respaldo') THEN
    CREATE ROLE fnanc_respaldo LOGIN PASSWORD 'fnanc_respaldo_local';
  END IF;
END
$$;

GRANT CONNECT ON DATABASE fnanc TO fnanc_api;
GRANT USAGE ON SCHEMA public TO fnanc_api;

GRANT CONNECT ON DATABASE fnanc TO fnanc_respaldo;
GRANT USAGE ON SCHEMA public TO fnanc_respaldo;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO fnanc_respaldo;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO fnanc_respaldo;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO fnanc_respaldo;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO fnanc_respaldo;
