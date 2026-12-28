# FNANC: planificación del proyecto

PWA para registrar y medir gastos personales. Requisito de costo: **todo gratuito**.

## Índice

1. Alcance
2. Reglas de negocio
3. Pantallas y diseño
4. Stack y servicios gratuitos
5. Arquitectura
6. Convenciones de código
7. Base de datos
8. API y casos de uso
9. Seguridad
10. Git y secretos
11. Docker y entornos
12. CI/CD y releases
13. Respaldos y operación
14. Pruebas
15. Hoja de ruta
16. Decisiones y riesgos

## 1. Alcance

**Incluye en v1.0:** registro, verificación y reenvío de correo, inicio y cierre de sesión, recuperación y cambio de contraseña, categorías, ingresos, asignaciones, liberaciones, gastos, reversos, historial con filtros, saldo con gráfico, ajustes e instalación como PWA.

**Después de v1.0:** registro sin conexión, gastos recurrentes, alertas, exportar a CSV, 2FA, desarchivar categorías y baja de cuenta autoservicio, firma de imágenes y SBOM.

### Criterios de aceptación principales

- Un usuario no puede ver ni modificar datos de otro.
- El saldo siempre coincide con la suma de los movimientos.
- Repetir una petición (doble toque o reintento de red) no duplica el movimiento.
- La app se instala en el teléfono y muestra su interfaz aunque la API esté arrancando.

## 2. Reglas de negocio

Modelo de sobres. Lo que sobra en una categoría se acumula.

| Concepto | Cálculo |
|---|---|
| Saldo | ingresos − gastos |
| Disponible de una categoría | asignaciones − liberaciones − gastos |
| Por asignar | saldo − suma de disponibles |

| Tipo | Efecto en saldo | Efecto en disponible |
|---|---|---|
| `INGRESO` | suma | ninguno |
| `ASIGNACION` | ninguno | suma |
| `LIBERACION` | ninguno | resta |
| `GASTO` | resta | resta |
| `REVERSO` | el contrario del original | el contrario del original |

- No se puede asignar más que el monto por asignar.
- No se puede gastar ni liberar más que el disponible de la categoría.
- No se permite un reverso que deje el disponible o el monto por asignar en negativo.
- Un reverso no se puede revertir ni apuntar a sí mismo.
- Los movimientos no se editan ni borran.
- Para archivar una categoría, su disponible debe ser cero. En v1.0 archivar es definitivo.
- No se permiten ediciones (`PATCH /categorias/:id`), movimientos (`ASIGNACION`, `LIBERACION`, `GASTO`) ni reversos sobre una categoría archivada.
- La moneda no cambia una vez que existen movimientos; el cambio previo se realiza con bloqueo `SELECT … FOR UPDATE` sobre el usuario.
- El correo electrónico no se cambia en v1.0.
- **Verificación de cuenta:** el enlace pide además la contraseña elegida en el registro; abrirlo no basta. Así, quien registre un correo ajeno no consigue que su dueño active la cuenta. El endpoint valida primero el token antes de ejecutar Argon2id (con límite de intentos por token). Quien no conozca la contraseña usa "recuperar contraseña" (habilitado también para cuentas no verificadas), que al restablecerla marca el correo como verificado y revoca todas las sesiones.
- Un registro repetido sobre un correo no verificado no cambia sus datos: reenvía la verificación respetando el enfriamiento, sin revelar si la cuenta existía.
- **`fecha_operacion`:** representa la fecha local del movimiento y no puede ser futura (se admite un margen técnico máximo de +1 día respecto a UTC por diferencia horaria). El orden del historial y los saldos parciales (`disponible_anterior`, `disponible_posterior`) siguen el orden de registro `(creado_en, id)`.
- **Idempotencia:** `POST /movimientos` y `POST /movimientos/:id/reverso` requieren la cabecera `Idempotency-Key` (UUID). Un reintento con la misma clave y el mismo contenido devuelve el movimiento original (`200 OK`); la misma clave con distinto contenido responde `409 Conflict`.

## 3. Pantallas y diseño

| Pantalla | Estado |
|---|---|
| Iniciar sesión | En mockup |
| Registro, pasos 1 y 2 | En mockup |
| Inicio | Falta gráfico por categorías y botón "+" |
| Historial | En mockup |
| Categorías | En mockup, falta mostrar disponible |
| Ajustes | En mockup |
| Nuevo movimiento | Por diseñar |
| Detalle, creación y edición de categoría | Por diseñar |
| Perfil | Por diseñar |
| Recuperar y restablecer contraseña, verificar correo | Por diseñar |
| Estados vacíos, de carga y de error | Por diseñar |

**Correcciones a los mockups y detalles de interfaz**

- En "Dirección", quitar el placeholder "Contraseña". Dirección y fecha de nacimiento se eliminan del registro por minimización de datos.
- Textos del historial con moneda dinámica según el usuario (sin fijar una moneda en el texto):
  - `ASIGNACION`: "Se agregaron {monto} a la categoría"
  - `LIBERACION`: "Se retiraron {monto} de la categoría"
  - Definir textos consistentes también para `INGRESO`, `GASTO` y `REVERSO`.
- El color del texto de cada categoría se calcula según la luminancia relativa WCAG 2.1 respecto al fondo (contraste mínimo 4.5:1). Si se permite selección libre de color, los tonos claros llevan borde o se limita la selección a una paleta validada con contraste mínimo 3:1 sobre fondo claro.
- **Gráfico en Inicio:** componente SVG propio y liviano (accesible, con resumen textual para lectores de pantalla) que muestra el disponible por categoría activa; opcionalmente se puede mostrar el gasto del mes en curso como vista de lectura filtrada por `fecha_operacion`.

**Tipografía:** fuente del sistema (SF Pro en dispositivos Apple) e Inter alojada en el proyecto para el resto. No se distribuyen los archivos de SF Pro.

```css
--fuente-base: -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif;
```

**PWA y accesibilidad:** manifest, iconos, `env(safe-area-inset-*)`, áreas táctiles de al menos 44 px, contraste AA, etiquetas en todos los campos, primitivas accesibles con **Angular Aria** y aviso de nueva versión mediante `SwUpdate`.

## 4. Stack y servicios gratuitos

| Capa | Elección |
|---|---|
| Frontend | Angular 22 (`OnPush` por defecto, signals, Signal Forms, `httpResource`, Angular Aria, `@angular/pwa`) |
| Backend | NestJS + TypeScript |
| Base de datos | PostgreSQL + Prisma |
| Validación | Zod, contratos compartidos |
| Monorepo y paquetes | Bun workspaces |
| Runtime | Node 24 LTS |
| Pruebas | Vitest, Supertest, Playwright |

Nota de compatibilidad: Angular 22 requiere TypeScript 6. En `v0.1` se validará la compatibilidad de NestJS (`experimentalDecorators` y `emitDecoratorMetadata`) y Prisma con TypeScript 6 o se aislará la versión de TypeScript por paquete.

| Necesidad | Servicio gratuito | Límite a vigilar |
|---|---|---|
| Frontend y dominio `*.pages.dev` | Cloudflare Pages | 100 000 peticiones/día en Functions |
| Protección anti-bots | Cloudflare Turnstile | Uso en endpoints públicos de correo |
| API | Render Free | 512 MB RAM, 0.1 vCPU; se duerme a los 15 min (~1 min en despertar); 750 h/mes |
| Base de datos | Neon Free | 1 GB y 100 CU-horas/mes; escala a cero tras 5 min |
| Correo | Brevo, por API HTTPS | 300 al día, con su marca; puede caer en spam sin dominio propio |
| Código, CI/CD, imágenes | GitHub, Actions, GHCR | Repositorio público |

Los límites se consultaron en diciembre de 2026 y pueden cambiar.

## 5. Arquitectura

Monolito modular con un solo despliegue.

```
Navegador (PWA)
   │ HTTPS
Cloudflare Pages ── archivos estáticos
   │ Function /api/*  (añade cabecera secreta y reenvía CF-Connecting-IP)
Render: API NestJS ── Brevo (correo)
   │ TLS
Neon: PostgreSQL
```

```
fnanc/
├─ apps/
│  ├─ web/
│  │  ├─ functions/api/[[path]].ts   # proxy exclusivo para /api/* hacia Render
│  │  └─ src/app/
│  │     ├─ nucleo/                  # sesión, interceptores, guardas
│  │     ├─ compartido/              # componentes y pipes
│  │     └─ funcionalidades/
│  │        ├─ autenticacion/
│  │        ├─ inicio/
│  │        ├─ movimientos/
│  │        ├─ historial/
│  │        ├─ categorias/
│  │        └─ ajustes/
│  └─ api/
│     ├─ prisma/
│     └─ src/
│        ├─ comun/                   # filtros, guardas, registros
│        └─ modulos/
│           ├─ autenticacion/
│           ├─ usuarios/
│           ├─ categorias/
│           ├─ movimientos/
│           └─ resumen/
├─ packages/contratos/               # esquemas Zod y tipos (compilados a JS para Node 24)
├─ infra/                            # docker y scripts
├─ docs/decisiones/                  # ADR
├─ .github/workflows/
├─ package.json                      # "workspaces": ["apps/*", "packages/*"]
├─ bun.lock
└─ bunfig.toml
```

Capas de cada módulo:

| Carpeta | Contenido |
|---|---|
| `presentacion/` | Controladores |
| `aplicacion/` | Casos de uso |
| `dominio/` | Reglas puras, sin NestJS ni Prisma |
| `infraestructura/` | Repositorios y servicios externos |

Un módulo usa otro solo a través de su interfaz pública.

**Reglas del proxy en Cloudflare Pages Functions:**

- Reside exclusivamente en `functions/api/[[path]].ts` (sin `_middleware.ts` raíz) para que los archivos estáticos no consuman cuota de Functions.
- Agrega `SECRETO_PROXY`, reenvía `CF-Connecting-IP` en una cabecera dedicada, usa `AbortController` para tiempos límite limpios y preserva intactas las cabeceras `Set-Cookie`.
- La API no define atributo `Domain` en las cookies para que queden ligadas al origen de Cloudflare Pages.

## 6. Convenciones de código

- Variables, funciones, tablas y columnas en español neutro, sin tildes ni ñ.
- `snake_case` en la base de datos, `camelCase` en variables y funciones, `PascalCase` en clases, `kebab-case` en archivos y `UPPER_SNAKE_CASE` en códigos de error de negocio (por ejemplo, `DISPONIBLE_INSUFICIENTE`, `CATEGORIA_ARCHIVADA`).
- Lo que impone el framework (`Controller`, `get`, `ngOnInit`) permanece en inglés.
- TypeScript en modo estricto, ESLint y Prettier.

### Uso de Bun

- Bun instala paquetes y ejecuta scripts. La API corre sobre Node 24 tanto en local como en producción.
- Instalar: `bun install --frozen-lockfile`. Por paquete: `bun run --filter api build`.
- Pruebas: `bun run test` (Vitest), no `bun test`.
- La versión de Bun se fija en `packageManager` y es la misma en local, CI y Docker.
- Los scripts de instalación bloqueados (por ejemplo, de Prisma o Argon2) se autorizan uno a uno en `trustedDependencies`.
- Para un parche crítico con menos de 7 días, se añade la versión exacta (`"paquete@x.y.z"`) a `minimumReleaseAgeExcludes` en `bunfig.toml`, se documenta y se retira después.

```toml
# bunfig.toml
[install]
minimumReleaseAge = 604800   # 7 días
```

## 7. Base de datos

```
monedas 1──N usuarios
usuarios 1──N sesiones, tokens_verificacion, categorias, movimientos, eventos_auditoria
categorias 1──N movimientos   (un ingreso no tiene categoría)
movimientos 1──0..1 movimientos   (reverso)
```

```sql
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

CREATE INDEX idx_movimientos_fecha
  ON movimientos (usuario_id, fecha_operacion DESC);
CREATE INDEX idx_movimientos_categoria ON movimientos (categoria_id);

CREATE TABLE eventos_auditoria (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id UUID REFERENCES usuarios ON DELETE SET NULL,
  accion     VARCHAR(50) NOT NULL,
  ip         INET,
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_eventos_auditoria_usuario_fecha
  ON eventos_auditoria (usuario_id, creado_en DESC);
```

Consultas clave:

```sql
-- Saldo
SELECT COALESCE(SUM(efecto_saldo), 0) FROM movimientos WHERE usuario_id = $1;

-- Disponible por categoría activa
SELECT c.id, c.nombre, c.color,
       COALESCE(SUM(m.efecto_disponible), 0) AS disponible
FROM categorias c
LEFT JOIN movimientos m ON m.categoria_id = c.id
WHERE c.usuario_id = $1 AND c.archivada_en IS NULL
GROUP BY c.id;
```

Notas:

- El dinero se guarda en céntimos: `310.00` es `31000`. En v1.0 todas las monedas soportadas usan 2 decimales (`decimales = 2`).
- Cada movimiento, el cambio de moneda y el archivado de categoría se ejecutan en una transacción con `SELECT … FOR UPDATE` sobre la fila del usuario para serializar operaciones concurrentes.
- Un trigger `BEFORE INSERT` en `movimientos` garantiza a nivel de base de datos que: (1) si `categoria_id` no es nulo, la categoría pertenezca al usuario y no esté archivada; y (2) si `tipo = 'REVERSO'`, el movimiento original no sea otro `REVERSO` y sus valores (`categoria_id`, `monto_centimos`, `efecto_saldo`, `efecto_disponible`) sean exactamente los inversos del original. El cálculo exacto de `disponible_anterior` y la regla `por asignar >= 0` se validan en el caso de uso bajo el bloqueo de usuario.
- Las claves foráneas compuestas en `movimientos` son `DEFERRABLE INITIALLY DEFERRED` para que un borrado en cascada desde `usuarios` (en pruebas o futura baja de cuenta) no falle por el orden de eliminación.
- La API usa un rol restringido con solo `SELECT` e `INSERT` sobre `movimientos`, además de los permisos mínimos necesarios sobre las demás tablas y la secuencia de `eventos_auditoria`. Las migraciones usan otro rol.
- Los `CHECK`, triggers e índices parciales o con `lower()` se escriben manualmente en las migraciones de Prisma.

## 8. API y casos de uso

Prefijo `/api/v1`.

| Método y ruta | Caso de uso |
|---|---|
| `POST /autenticacion/registro` | `registrarUsuario` |
| `POST /autenticacion/verificacion` (token y contraseña) | `verificarCorreo` |
| `POST /autenticacion/verificacion/reenvio` | `reenviarVerificacion` |
| `POST /autenticacion/ingreso` | `iniciarSesion` |
| `POST /autenticacion/renovacion` | `renovarSesion` |
| `POST /autenticacion/salida` | `cerrarSesion` |
| `POST /autenticacion/recuperacion` | `solicitarRecuperacion` |
| `POST /autenticacion/restablecimiento` | `restablecerContrasena` |
| `GET /monedas` | `listarMonedas` |
| `GET, POST /categorias` | `listarCategorias`, `crearCategoria` |
| `PATCH, DELETE /categorias/:id` | `actualizarCategoria`, `archivarCategoria` |
| `GET, POST /movimientos` | `listarMovimientos`, `registrarMovimiento` |
| `POST /movimientos/:id/reverso` | `revertirMovimiento` |
| `GET /resumen` | `obtenerResumen` |
| `GET, PATCH /usuarios/yo` | `obtenerPerfil`, `actualizarPerfil` |
| `PATCH /usuarios/yo/contrasena` | `cambiarContrasena` |
| `GET /salud` | `comprobarSalud` (sin consultar la base) |

Notas de contrato:

- `GET /movimientos` usa paginación por cursor `(creado_en, id)` y acepta filtros opcionales: `categoriaId`, `tipo`, `desde`, `hasta` y `limite`.
- `POST /movimientos` y `POST /movimientos/:id/reverso` requieren cabecera `Idempotency-Key` (UUID).
- `GET /resumen` devuelve saldo total, monto por asignar, disponible por cada categoría activa y gasto acumulado del mes en curso (solo consulta por `fecha_operacion`).
- `GET /usuarios/yo` incluye `puedeCambiarMoneda` (booleano). `PATCH /usuarios/yo` permite actualizar nombres, apellidos y moneda (si aún no hay movimientos), pero no el correo.
- `PATCH /usuarios/yo/contrasena` solicita la contraseña actual y revoca las demás sesiones activas del usuario.

## 9. Seguridad

| OWASP Top 10:2025 | Medida |
|---|---|
| A01 Control de acceso | Filtrar por `usuario_id` de la sesión, 404 en recursos ajenos, FKs compuestas en DB, pruebas con dos usuarios |
| A02 Mala configuración | Helmet (respuestas `/api/*`), CSP en `_headers` de Cloudflare Pages para la web estática (permite `https://challenges.cloudflare.com` en `script-src`, `frame-src` y `connect-src`; `script-src` sin `'unsafe-inline'`, `style-src` con `'unsafe-inline'` para estilos de Angular y Turnstile), HSTS, mismo origen y errores sin detalles |
| A03 Cadena de suministro | `bun.lock`, `bun audit`, Dependabot (versiones con cooldown), espera de 7 días, escaneo de imágenes, Actions fijadas por SHA |
| A04 Fallos criptográficos | HTTPS, Argon2id, tokens aleatorios guardados como hash |
| A05 Inyección | Consultas parametrizadas, Zod estricto, sin `innerHTML` |
| A06 Diseño inseguro | Modelo de amenazas, límites de peticiones, Cloudflare Turnstile en endpoints de correo |
| A07 Autenticación | Verificación de correo, límite de intentos persistido en DB, mensajes genéricos |
| A08 Integridad | Ramas protegidas, despliegue solo desde CI con tag/digest inmutable |
| A09 Registro y alertas | Logs JSON sin datos sensibles, auditoría, avisos por fallos repetidos |
| A10 Condiciones excepcionales | Filtro global, rollback, denegar por defecto, tiempos límite |

- **Sesión:** token de acceso de 10 a 15 minutos en memoria; token de renovación rotativo en cookie `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/autenticacion`. Su reutilización revoca la familia.
- **Concurrencia en renovación:** el interceptor de Angular coordina un bloqueo de petición única (*single-flight*) y sincroniza pestañas (`navigator.locks` / `BroadcastChannel`) para evitar renovaciones paralelas con el mismo token; en el backend la rotación bloquea la fila con `SELECT … FOR UPDATE`.
- **CSRF:** validar `Origin` en las rutas que usan cookie.
- **Proxy:** la API valida `SECRETO_PROXY` en tiempo constante (`crypto.timingSafeEqual`) y solo entonces confía en la IP reenviada desde `CF-Connecting-IP`. La única excepción sin esa cabecera es `/salud` (para el healthcheck interno de Render), que responde únicamente estado básico sin datos sensibles.
- **Protección de cuota de correo y límites:** Cloudflare Turnstile en `/registro`, `/recuperacion` y `/verificacion/reenvio`, junto con enfriamiento persistido en PostgreSQL (`tokens_verificacion` / `eventos_auditoria`) para no perder estado cuando Render duerme.
- **Argon2id:** empezar con 19 MiB, 2 iteraciones y paralelismo 1, protegido con un semáforo de concurrencia en proceso (máximo 2–3 operaciones simultáneas en registro, ingreso, verificación y cambio de contraseña) para evitar caídas por falta de memoria en 512 MB RAM / 0.1 vCPU, y medir en Render.
- **Service worker:** en `ngsw-config.json` excluir `/api/**` tanto de `dataGroups` como de `navigationUrls` para no cachear respuestas privadas ni interceptar peticiones a la API.
- **Verificación:** usar OWASP ASVS como lista detallada.

## 10. Git y secretos

- `main` protegida; ramas `funcionalidad/…` y `correccion/…`; siempre pull request.
- Commits convencionales: `feat(movimientos): registrar gasto`.
- Solo se versiona `.env.ejemplo`. `gitleaks` en pre-commit y CI; secret scanning y push protection activos.
- La API valida sus variables al arrancar.
- Un secreto filtrado se rota.

| Variable | Dónde vive |
|---|---|
| `URL_BASE_DATOS` | Render |
| `URL_BASE_DATOS_MIGRACION` | GitHub Secrets |
| `SECRETO_ACCESO` | Render |
| `CLAVE_API_CORREO` | Render |
| `CLAVE_SECRETA_TURNSTILE` | Render |
| `SECRETO_PROXY` | Render y Cloudflare |
| `ENLACE_DESPLIEGUE` | GitHub Secrets |
| `TOKEN_CLOUDFLARE` | GitHub Secrets |
| `URL_BASE_DATOS_RESPALDO` (rol de solo lectura) | GitHub Secrets |
| `TOKEN_RESPALDOS` (solo el repo de respaldos) | GitHub Secrets |
| `CLAVE_PUBLICA_RESPALDO` | GitHub Variables |

## 11. Docker y entornos

- `Dockerfile` multi-etapa para la API: instala y compila (incluyendo `packages/contratos` a JS en `dist/`) con `oven/bun` sobre Debian slim, y ejecuta en `node:24-slim` para mantener la misma `libc` (`glibc`) con binarios nativos (`argon2`, Prisma); usuario sin root y healthcheck.
- `compose.yaml` local: web, api corriendo sobre `node:24` (paridad con producción), PostgreSQL, migraciones y Mailpit.
- En producción solo la API corre como contenedor propio (Render); la web es estática.

| Entorno | Web | API | Base |
|---|---|---|---|
| Local | Angular en Docker | Docker (`node:24`) | PostgreSQL local |
| Pruebas en CI | Build | Contenedor final | PostgreSQL efímero |
| Producción | Cloudflare Pages | Render | Neon |

Las migraciones se ensayan antes en una rama de Neon.

## 12. CI/CD y releases

1. **Pull request:** lint, tipos, pruebas, build, gitleaks, CodeQL y `bun audit`. Este último también corre a diario de forma programada.

**Dependabot:** con Bun no abre PR de seguridad y sus alertas no ven dependencias transitivas. Se configura el ecosistema `bun` para actualizar versiones con `cooldown` de 7 días (alineado con `minimumReleaseAge`) y `bun audit` cubre las vulnerabilidades.

2. **Unión a `main`:** `release-please` prepara versión (SemVer) y changelog.
3. **Release:** construir imagen, probar arranque del contenedor final, escanear y publicar en GHCR con etiqueta de versión y digest.
4. **Producción:** aprobación manual, respaldo, migración, despliegue en Render mediante deploy hook con el parámetro `imgURL` apuntando a la versión inmutable (no `:latest`) y en Cloudflare Pages, prueba de humo.
5. **Si falla:** volver a la etiqueta/digest de la imagen anterior mediante `imgURL`. Las migraciones deben ser compatibles hacia atrás con la versión previa (patrón expandir y contraer).

Desactivar en Render y Cloudflare el despliegue automático por commit.

## 13. Respaldos y operación

- `pg_dump` diario usando el endpoint **directo** de Neon (sin pooler PgBouncer, igual que para migraciones) y un cliente `postgresql-client` de versión mayor igual o superior a la de Neon; cifrado con `age` antes de salir del runner y guardado como **asset de GitHub Release** en un repositorio privado aparte, con limpieza automática (30 diarios y 12 mensuales). Alternativa: Cloudflare R2 Free, si se registra método de pago.
- El rol `URL_BASE_DATOS_RESPALDO` requiere `CONNECT`, `USAGE` en el esquema `public`, `SELECT` en tablas y secuencias (`eventos_auditoria_id_seq`) y `ALTER DEFAULT PRIVILEGES` para objetos de futuras migraciones.
- El workflow solo conoce la clave **pública**. La clave privada se guarda fuera de GitHub, con dos copias (por ejemplo, gestor de contraseñas y USB). Sin ella los respaldos no se pueden recuperar.
- Probar la restauración una vez al mes.
- Revisar cada mes las cuotas de Neon, Render, Cloudflare Functions y Brevo.
- Al abrir la PWA se envía un ping ligero a `GET /api/v1/salud` con reintentos progresivos mientras la interfaz muestra "Conectando…". No se usa un cron externo 24/7 para no acercarse al tope de 750 h/mes de Render Free.

## 14. Pruebas

| Nivel | Qué cubre |
|---|---|
| Unitarias | Reglas de saldo, asignación, liberación, gasto, reverso, fechas e idempotencia |
| Integración | Endpoints con PostgreSQL real usando el **rol restringido de la API** (no el de migraciones) y validando triggers/CHECK |
| Seguridad | Acceso entre usuarios, rotación de tokens, validación de `SECRETO_PROXY`, Turnstile y límites |
| Concurrencia | Gastos simultáneos, claves de idempotencia repetidas, renovación concurrente de sesión y cambio de moneda frente al primer movimiento |
| Contenedor | Arranque de la imagen final (`node:24-slim`) validando `argon2`, Prisma y `/salud` |
| Extremo a extremo | Registro, verificación, ingreso, asignación, gasto, reverso e historial |

## 15. Hoja de ruta

| Versión | Entregable | Terminado cuando |
|---|---|---|
| v0.1 | Monorepo, Docker, CI | El pipeline pasa en verde, TS/workspace validados y contenedor final probado |
| v0.2 | Autenticación | Flujo completo con correo, reenvío, cambio de contraseña, Turnstile y pruebas |
| v0.3 | Categorías | Crear, editar y archivar (con bloqueo de movimientos en archivadas) |
| v0.4 | Movimientos e historial | Pruebas de cálculo, reversos, idempotencia, filtros y concurrencia |
| v0.5 | Inicio, Ajustes, PWA | Gráfico SVG, warm-up, `SwUpdate` e instalable en el teléfono |
| v1.0 | Producción | Lista OWASP ASVS revisada, respaldos automáticos y restauración probada |

## 16. Decisiones y riesgos

| Decisión o riesgo | Nota |
|---|---|
| Presupuesto acumulable | Confirmado |
| Sin disponible negativo | Confirmado: no se puede gastar más de lo disponible |
| Archivar categoría irreversible en v1.0 | Evita inconsistencias con reversos; desarchivar queda para después de v1.0 |
| Monolito modular | Menos complejidad que microservicios |
| Cambios en planes gratuitos | Docker y PostgreSQL estándar facilitan migrar |
| Arranque lento de Render | Mitigado con warm-up ping al abrir la PWA; aceptado por costo cero |
| Cuota de 300 correos/día en Brevo | Mitigado con Cloudflare Turnstile y enfriamiento persistido en DB |
| Correo en spam | Se resuelve con dominio propio, que cuesta dinero |
