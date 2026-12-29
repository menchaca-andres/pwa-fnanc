CREATE TYPE tipo_movimiento AS ENUM
  ('INGRESO','ASIGNACION','LIBERACION','GASTO','REVERSO');

CREATE TYPE tipo_token AS ENUM ('VERIFICAR_CORREO','RESTABLECER_CONTRASENA');

CREATE TABLE monedas (
  codigo    CHAR(3) PRIMARY KEY,
  nombre    VARCHAR(40) NOT NULL,
  simbolo   VARCHAR(5)  NOT NULL,
  decimales SMALLINT    NOT NULL DEFAULT 2 CHECK (decimales = 2)
);

INSERT INTO monedas (codigo, nombre, simbolo) VALUES
  ('PEN','Sol peruano','S/'),
  ('BOB','Boliviano','Bs'),
  ('USD','Dólar estadounidense','$');

CREATE TABLE usuarios (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombres              VARCHAR(80)  NOT NULL,
  apellidos            VARCHAR(80)  NOT NULL,
  correo               VARCHAR(254) NOT NULL,
  contrasena_hash      TEXT         NOT NULL,
  moneda_codigo        CHAR(3)      NOT NULL REFERENCES monedas,
  correo_verificado_en TIMESTAMPTZ,
  creado_en            TIMESTAMPTZ  NOT NULL DEFAULT now(),
  actualizado_en       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_usuarios_correo ON usuarios (lower(correo));

CREATE TABLE sesiones (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id  UUID NOT NULL REFERENCES usuarios ON DELETE CASCADE,
  familia_id  UUID NOT NULL,
  token_hash  TEXT NOT NULL UNIQUE,
  expira_en   TIMESTAMPTZ NOT NULL,
  usada_en    TIMESTAMPTZ,
  revocada_en TIMESTAMPTZ,
  creado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sesiones_usuario ON sesiones (usuario_id);
CREATE INDEX idx_sesiones_familia ON sesiones (familia_id);

CREATE TABLE tokens_verificacion (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios ON DELETE CASCADE,
  tipo       tipo_token NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expira_en  TIMESTAMPTZ NOT NULL,
  usado_en   TIMESTAMPTZ,
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_tokens_verificacion_usuario_tipo
  ON tokens_verificacion (usuario_id, tipo);

CREATE TABLE categorias (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id   UUID NOT NULL REFERENCES usuarios ON DELETE CASCADE,
  nombre       VARCHAR(40) NOT NULL,
  color        CHAR(7) NOT NULL CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  archivada_en TIMESTAMPTZ,
  creado_en    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, usuario_id)
);
CREATE UNIQUE INDEX uq_categorias_nombre
  ON categorias (usuario_id, lower(nombre)) WHERE archivada_en IS NULL;

CREATE TABLE movimientos (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id           UUID NOT NULL REFERENCES usuarios ON DELETE CASCADE,
  categoria_id         UUID,
  tipo                 tipo_movimiento NOT NULL,
  monto_centimos       BIGINT NOT NULL CHECK (monto_centimos > 0),
  efecto_saldo         BIGINT NOT NULL,
  efecto_disponible    BIGINT NOT NULL,
  disponible_anterior  BIGINT,
  disponible_posterior BIGINT,
  nota                 VARCHAR(140),
  fecha_operacion      DATE NOT NULL,
  clave_idempotencia   UUID NOT NULL,
  hash_solicitud       CHAR(64) NOT NULL,
  reversa_de_id        UUID UNIQUE,
  creado_en            TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (id, usuario_id),
  UNIQUE (usuario_id, clave_idempotencia),
  FOREIGN KEY (categoria_id, usuario_id)
    REFERENCES categorias (id, usuario_id) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (reversa_de_id, usuario_id)
    REFERENCES movimientos (id, usuario_id) DEFERRABLE INITIALLY DEFERRED,

  CHECK ((tipo = 'REVERSO') = (reversa_de_id IS NOT NULL)),
  CHECK (reversa_de_id IS NULL OR reversa_de_id <> id),
  CHECK (
    (tipo = 'INGRESO' AND categoria_id IS NULL
       AND efecto_saldo = monto_centimos AND efecto_disponible = 0) OR
    (tipo = 'ASIGNACION' AND categoria_id IS NOT NULL
       AND efecto_saldo = 0 AND efecto_disponible = monto_centimos) OR
    (tipo = 'LIBERACION' AND categoria_id IS NOT NULL
       AND efecto_saldo = 0 AND efecto_disponible = -monto_centimos) OR
    (tipo = 'GASTO' AND categoria_id IS NOT NULL
       AND efecto_saldo = -monto_centimos AND efecto_disponible = -monto_centimos) OR
    (tipo = 'REVERSO' AND (
       (categoria_id IS NULL AND efecto_saldo = -monto_centimos AND efecto_disponible = 0) OR
       (categoria_id IS NOT NULL AND efecto_saldo = 0 AND efecto_disponible = -monto_centimos) OR
       (categoria_id IS NOT NULL AND efecto_saldo = 0 AND efecto_disponible = monto_centimos) OR
       (categoria_id IS NOT NULL AND efecto_saldo = monto_centimos AND efecto_disponible = monto_centimos)
    ))
  ),
  CHECK (
    (categoria_id IS NULL AND efecto_disponible = 0
       AND disponible_anterior IS NULL AND disponible_posterior IS NULL) OR
    (categoria_id IS NOT NULL
       AND disponible_anterior IS NOT NULL AND disponible_posterior IS NOT NULL
       AND disponible_posterior >= 0
       AND disponible_posterior = disponible_anterior + efecto_disponible)
  )
);
CREATE INDEX idx_movimientos_historial
  ON movimientos (usuario_id, creado_en DESC, id DESC);
CREATE INDEX idx_movimientos_fecha
  ON movimientos (usuario_id, fecha_operacion DESC);
CREATE INDEX idx_movimientos_categoria ON movimientos (categoria_id);

CREATE FUNCTION validar_movimiento() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp AS $$
DECLARE
  original movimientos%ROWTYPE;
BEGIN
  IF NEW.categoria_id IS NOT NULL THEN
    PERFORM 1 FROM categorias
      WHERE id = NEW.categoria_id AND usuario_id = NEW.usuario_id
        AND archivada_en IS NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'CATEGORIA_NO_DISPONIBLE' USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF NEW.tipo = 'REVERSO' THEN
    SELECT * INTO original FROM movimientos
      WHERE id = NEW.reversa_de_id AND usuario_id = NEW.usuario_id;
    IF NOT FOUND
       OR original.tipo = 'REVERSO'
       OR NEW.categoria_id IS DISTINCT FROM original.categoria_id
       OR NEW.monto_centimos <> original.monto_centimos
       OR NEW.efecto_saldo <> -original.efecto_saldo
       OR NEW.efecto_disponible <> -original.efecto_disponible THEN
      RAISE EXCEPTION 'REVERSO_INVALIDO' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_movimiento
  BEFORE INSERT ON movimientos
  FOR EACH ROW EXECUTE FUNCTION validar_movimiento();

CREATE TABLE eventos_auditoria (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id UUID REFERENCES usuarios ON DELETE SET NULL,
  accion     VARCHAR(50) NOT NULL,
  ip         INET,
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_eventos_auditoria_usuario_fecha
  ON eventos_auditoria (usuario_id, creado_en DESC);

-- Privilegios minimos para los roles de aplicacion y respaldo (cuando existen en la instancia)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fnanc_api') THEN
    GRANT SELECT ON monedas TO fnanc_api;
    GRANT SELECT, INSERT, UPDATE ON usuarios, sesiones, tokens_verificacion, categorias TO fnanc_api;
    GRANT SELECT, INSERT ON movimientos, eventos_auditoria TO fnanc_api;
    GRANT USAGE, SELECT ON SEQUENCE eventos_auditoria_id_seq TO fnanc_api;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fnanc_respaldo') THEN
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO fnanc_respaldo;
    GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO fnanc_respaldo;
  END IF;
END
$$;
