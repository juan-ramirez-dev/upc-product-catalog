# Plan de desarrollo: Catálogo de productos UPC

Entrega: 2026-12-07, 10:00 p. m. hora El Salvador (11:00 p. m. Bogotá). Plan armado a las 2:05 p. m. SV.
Decisiones de negocio y seguridad: ver `decisiones.md`.

## Stack y convenciones (siguiendo mis proyectos NestJS y Next.js existentes)

- pnpm, Node 20, TypeScript estricto, Prettier (singleQuote, printWidth 100, trailingComma es5).
- API: NestJS 11, `@nestjs/config`, `class-validator` + `class-transformer`, TypeORM + `pg` (migraciones y soft delete nativos), `@nestjs/jwt`, `bcrypt`, `csv-parse`, Jest.
  Sin CQRS: el dominio es un CRUD y CQRS sería sobreingeniería para la prueba.
- Web: Next.js 15 App Router, React 19, Tailwind v4, shadcn/ui (Radix) y lucide-react.
- Código, carpetas y archivos en inglés. Mensajes al usuario en español.
- Commits: Conventional Commits en español, como los ejemplos del PDF.

## Estructura del repo (monorepo simple, sin workspaces)

```
upc-product-catalog/
  api/                      NestJS, puerto 3000
    src/
      config/               configuration.ts (env tipado)
      common/
        errors/             error-catalog.ts, app.exception.ts, all-exceptions.filter.ts
        guards/             jwt-auth.guard.ts, roles.guard.ts
        decorators/         roles.decorator.ts, current-user.decorator.ts, public.decorator.ts
        logger/             file logger (logs/app.log) con requestId
        middleware/         request-id.middleware.ts
      database/
        migrations/
        data-source.ts      para el CLI de TypeORM
      modules/
        auth/               POST /auth/login, GET /auth/me
        users/              entidad + servicio
        catalog/            categories + subcategories (solo lectura)
        products/           CRUD, warnings, soft delete
        import/             seed del CSV, import_issues, GET /warnings
        health/             GET /health
      main.ts
    test/
  web/                      Next.js, puerto 3001
    app/
      (auth)/login/
      (app)/products/       listado, [id], new, [id]/edit
      (app)/warnings/       solo admin
      api/                  BFF: auth/login, auth/logout, auth/me, [...path] proxy
    components/ui/          shadcn
    lib/                    api-client (cliente → /api), server/nest.ts (servidor → Nest)
    middleware.ts           redirige a /login si no hay cookie
  data/productos.csv        respaldo de la carga inicial
  docker-compose.yml        el entregado + healthcheck de la API (HU-E2)
  .env                      valores ficticios de desarrollo
  ia/  README.md, prompts/, planes/
  README.md
```

## Modelo de datos (PostgreSQL)

- `categories`: id, code (único), name (nullable)
- `subcategories`: id, code (único), category_id → categories
- `products`: id, upc_code CHAR(12) con CHECK solo dígitos, upc_description (nullable),
  subcategory_id NOT NULL → subcategories, source_id (Id del CSV, nullable, no único),
  date_added, updated_date (timestamptz), added_by, modified_by, deleted_at, deleted_by,
  warnings (jsonb, lista de códigos).
  Índice único en upc_code WHERE deleted_at IS NULL.
  La categoría del producto sale de su subcategoría: no se guarda dos veces.
- `users`: id, email (único), password_hash, role ('admin' | 'manager')
- `import_issues`: id, row_number (único), source_id, raw (jsonb), reason_code, reason, created_at

## Reglas de la carga (seed)

Comando, desde api/: `pnpm seed`. Idempotente y con resumen al final.

- Parser CSV real (comillas y comas dentro del nombre). Trim de todos los campos. Códigos a mayúscula.
- Fila idéntica repetida → se ignora y cuenta en el resumen.
- Va a `import_issues` (filas pendientes): UPC que no son 12 dígitos (103, 104, 105), UPC repetido (101), sin subcategoría (114), columnas corridas (118).
- Entra a `products` con advertencias:
  - MISSING_DESCRIPTION (111)
  - INVALID_CHECK_DIGIT (106)
  - CATEGORY_MISMATCH: la categoría se toma del prefijo de la subcategoría (112, 113)
  - INVALID_DATE: fecha inválida o fuera de ISO 8601 queda en null (115, 116)
  - DATES_OUT_OF_ORDER (117)
- Usuarios admin y manager con bcrypt (upsert por email).
- Repetir el seed: categorías y subcategorías ON CONFLICT DO NOTHING; productos solo si el UPC no existe (incluidos los borrados lógicamente); issues por row_number.
- La misma función `computeWarnings()` se usa en el seed y al crear o editar: si el admin completa la descripción, la advertencia desaparece.

## API (todas con `Authorization: Bearer` salvo login y health)

| Método y ruta | Rol |
|---|---|
| POST /auth/login | público |
| GET /auth/me | admin, manager |
| GET /products | admin, manager |
| GET /products/:id | admin, manager |
| POST /products | admin |
| PATCH /products/:id | admin |
| DELETE /products/:id | admin (soft delete) |
| GET /categories | admin, manager |
| GET /categories/:code/subcategories | admin, manager |
| GET /warnings | admin (productos con advertencias + filas pendientes) |
| GET /products/export.csv | admin, manager (extra opcional) |
| GET /health | público |

Errores: `{ code, message, requestId, fields? }`. Ejemplos del catálogo:
AUTH_INVALID_CREDENTIALS 401 "Credenciales incorrectas" · AUTH_UNAUTHORIZED 401 · AUTH_FORBIDDEN 403 ·
PRODUCT_NOT_FOUND 404 · VALIDATION_FAILED 400 (con fields) · PRODUCT_UPC_ALREADY_EXISTS 409 (con existingProductId) ·
SUBCATEGORY_NOT_IN_CATEGORY 400 · INTERNAL_ERROR 500 "Ocurrió un error inesperado. Código de soporte: {requestId}".
El detalle técnico solo va a logs/app.log con el requestId.

## Web (BFF)

- El navegador solo llama a `/api/*` de Next. Next lee la cookie httpOnly (`session`, 8 h, SameSite=Lax) y llama a Nest con Bearer.
- `API_URL` solo en el servidor de Next. Sin `NEXT_PUBLIC_*`.
- Pantallas: login · listado (tabla con descripción, UPC, categoría, subcategoría, alta, modificación; acciones solo admin) · detalle · crear/editar (selects dependientes, validación en el Front, alerta de UPC repetido con enlace) · confirmación de borrado (AlertDialog) · advertencias (solo admin) · logout.
- El rol para la UI sale de `GET /auth/me`; el permiso real lo aplica la API.

## Docker: que funcione igual en cualquier computador

- `api/Dockerfile` y `web/Dockerfile` multi-stage (deps → build → runtime), Node 20 alpine, pnpm vía corepack, usuario no root. Next con `output: 'standalone'`.
- `docker-compose.yml` (el entregado, extendido):
  - `db`: postgres:16-alpine, igual al entregado.
  - `api`: corre las migraciones al arrancar y luego la API. Healthcheck con `GET /health` (HU-E2).
  - `seed`: servicio de una sola ejecución que espera a la API sana, corre la carga inicial y termina. Es idempotente.
  - `web`: espera a la API sana. Habla con Nest por la red interna de Docker (`API_URL=http://api:3000`).
  - `adminer`: opcional, perfil `tools`, igual al entregado.
- Resultado: `cp .env.example .env && docker compose up --build` y la app queda en http://localhost:3001 con datos cargados.
- También se documenta el camino sin Docker (solo db en Docker y `pnpm dev` en api y web).

## CI/CD (simulado, GitHub Actions + AWS)

Ramas y ambientes: `develop` → development · `main` → staging · `production` → production.
Cada push a esas ramas corre CI y luego el deploy de su ambiente, con las migraciones antes de desplegar la API.

- `.github/workflows/ci.yml` (push y PR a cualquier rama): lint, typecheck, pruebas Jest y build de api y web, y build de las imágenes Docker.
- `.github/workflows/deploy.yml` (push a develop, main o production):
  1. Resuelve el ambiente según la rama (GitHub Environments, con aprobación manual en production).
  2. API: build de la imagen → push a ECR → `typeorm migration:run` contra la base RDS del ambiente → deploy a ECS Fargate.
  3. Web: build de la imagen → push a ECR → deploy a ECS Fargate detrás de CloudFront → los estáticos de `_next/static` a S3 → invalidación de CloudFront.
  4. Si el ambiente no tiene configurados los secretos, el job lo dice en el log y termina sin fallar (modo simulación). Así el repo público queda en verde.
- Credenciales de AWS por OIDC (`aws-actions/configure-aws-credentials` con `role-to-assume`): sin access keys de larga vida en GitHub.
- Secretos y variables por ambiente en GitHub: `AWS_ROLE_ARN`, `AWS_REGION`, `ECR_API_REPOSITORY`, `ECR_WEB_REPOSITORY`, `ECS_CLUSTER`, `ECS_API_SERVICE`, `ECS_WEB_SERVICE`, `DATABASE_URL`, `S3_STATIC_BUCKET`, `CLOUDFRONT_DISTRIBUTION_ID`. El `JWT_SECRET` vive en AWS Secrets Manager y lo inyecta la task de ECS, no GitHub.
- El README explica qué crear en AWS y qué secretos cargar en GitHub para que el despliegue y las migraciones corran solos.

Nota de arquitectura: el Front no puede ir como sitio estático en S3 + CloudFront, porque el BFF (route handlers con la cookie) necesita un servidor. Por eso CloudFront va delante de un contenedor de Next, y S3 solo sirve los archivos estáticos.

## Fases, horarios (SV) y commits

| Fase | Hora | Qué sale | Commits aprox. |
|---|---|---|---|
| 0 | 14:15–14:50 | Repo, scaffolding de api y web, Dockerfiles, compose completo, .env, esqueleto de ia/ y README | 4 |
| 1 | 14:40–16:00 | Config, TypeORM, entidades, migración, seed con advertencias y pendientes, resumen | 4–5 |
| 2 | 16:00–16:50 | Catálogo de errores, filtro global, logger a archivo, auth (bcrypt, JWT 8 h, guards, roles) | 3–4 |
| 3 | 16:50–17:50 | Products CRUD, categorías, soft delete, auditoría del servidor, 409, /warnings, /health | 4–5 |
| 4 | 17:50–20:10 | Web: BFF, middleware, login/logout, listado, detalle, formulario, borrado, advertencias | 6–8 |
| 5 | 20:10–20:40 | Jest: obligatorios, UPC único, login, roles | 2 |
| 6 | 20:40–21:05 | CI (ci.yml) y CD simulado (deploy.yml) con OIDC, ECR, migraciones, ECS, S3 y CloudFront | 2 |
| 7 | 21:05–21:35 | README completo (incluye cómo activar el CD), ia/, prueba desde clon limpio con Docker | 2 |
| — | 21:35–21:45 | Push final y respuesta al correo con el enlace | — |

Margen: 15 minutos. Si hay retraso, se recorta en este orden: export CSV → pruebas más allá de las 4 pedidas → pulido visual. El CI/CD no se recorta: es una petición explícita.

## Antes de empezar

- Docker Desktop está apagado: hay que abrirlo.
- Repo público en GitHub: crearlo es publicar, se confirma antes.
- ia/: esta conversación es el registro principal; prompts y planes se copian a ia/prompts y ia/planes.
