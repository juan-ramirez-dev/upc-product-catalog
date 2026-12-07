# Catálogo de productos UPC

Aplicación full-stack para administrar un catálogo de productos identificados por código UPC:
carga inicial desde CSV, API con autenticación JWT y roles, y un Front donde el **admin** consulta,
crea, edita y elimina productos y el **manager** solo consulta.

**Stack:** NestJS 11 (API) · Next.js 15 con App Router (Front) · PostgreSQL 16 · TypeORM · Docker.

## Contenido

1. [Levantar todo con Docker (recomendado)](#1-levantar-todo-con-docker-recomendado)
2. [Levantar sin Docker (desarrollo)](#2-levantar-sin-docker-desarrollo)
3. [Carga inicial](#3-carga-inicial)
4. [Credenciales de prueba y ejemplo de login](#4-credenciales-de-prueba-y-ejemplo-de-login)
5. [Recuperar la contraseña](#5-recuperar-la-contraseña)
6. [Cómo verificar cada criterio de aceptación](#6-cómo-verificar-cada-criterio-de-aceptación)
7. [Arquitectura](#7-arquitectura)
8. [Endpoints](#8-endpoints)
9. [Pruebas](#9-pruebas)
10. [CI/CD](#10-cicd)
11. [Supuestos y decisiones](#11-supuestos-y-decisiones)
12. [Estructura del repositorio](#12-estructura-del-repositorio)

## 1. Levantar todo con Docker (recomendado)

Requisitos: Docker Desktop (o Docker Engine + Compose v2) y los puertos 5432, 3000, 3001, 8025 y
1025 libres.

```bash
docker compose up --build
```

Eso es todo: el `.env` ya está en el repositorio con valores ficticios de desarrollo. El comando
levanta:

| Servicio | Qué hace | URL |
|---|---|---|
| `web` | El Front | **http://localhost:3001** |
| `api` | Corre las migraciones pendientes y levanta la API. Healthcheck con `GET /health` | http://localhost:3000 · documentación en **http://localhost:3000/docs** |
| `seed` | Ejecuta la carga inicial del CSV una vez, imprime el resumen y termina | `docker compose logs seed` |
| `db` | PostgreSQL 16 (el `docker-compose.yml` entregado, extendido) | `localhost:5432` |
| `mail` | Mailpit: bandeja de prueba que recibe los correos de recuperación de contraseña. Ningún correo sale de la máquina | **http://localhost:8025** |

Opcional, cliente SQL web: `docker compose --profile tools up -d adminer` → http://localhost:8080
(sistema PostgreSQL, servidor `db`, usuario `prueba`, contraseña `prueba123`, base `productos_upc`).

Reiniciar desde cero (borra los datos): `docker compose down -v`.

## 2. Levantar sin Docker (desarrollo)

Requisitos: Node.js 22 (o 20) y pnpm 10 (`corepack enable`). La base y el correo siguen en Docker.

```bash
docker compose up -d db mail

cd api
pnpm install
pnpm migration:run
pnpm seed
pnpm start:dev        # http://localhost:3000 (documentación en /docs)

# en otra terminal
cd web
pnpm install
pnpm dev              # http://localhost:3001
```

Ambos proyectos leen el `.env` de la raíz.

## 3. Carga inicial

- Con Docker la ejecuta el servicio `seed`. Para repetirla: `docker compose run --rm seed`.
- Sin Docker: `cd api && pnpm seed`.

La carga **se puede ejecutar varias veces sin duplicar información**: un producto se identifica por su
UPC y nunca se inserta dos veces (tampoco revive productos eliminados). Al terminar imprime:

```
┌─────────────────────────────────┬─────────┬───────┐
│ (index)                         │ creadas │ total │
├─────────────────────────────────┼─────────┼───────┤
│ Categorías                      │ 5       │ 5     │
│ Subcategorías                   │ 17      │ 17    │
│ Productos                       │ 113     │ 113   │
│ Filas pendientes (no cargables) │ 6       │ 6     │
│ Usuarios                        │ 2       │ 2     │
└─────────────────────────────────┴─────────┴───────┘
Productos con advertencias en esta carga: 7
Productos que ya existían (no se duplicaron): 0
Filas idénticas repetidas ignoradas: 1
```

Las 120 filas del CSV quedan cubiertas: 113 productos + 6 filas pendientes + 1 fila idéntica repetida.
Ninguna se pierde; ver [Supuestos y decisiones](#11-supuestos-y-decisiones).

## 4. Credenciales de prueba y ejemplo de login

| Usuario | Contraseña | Rol | Permisos |
|---|---|---|---|
| `admin@prueba.local` | `Admin123!` | admin | Consultar, crear, editar y eliminar |
| `manager@prueba.local` | `Manager123!` | manager | Solo consultar |

En el Front: http://localhost:3001 → iniciar sesión.

Contra la API directamente:

```bash
curl -X POST http://localhost:3000/auth/login \
  -H 'content-type: application/json' \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}'
# → { "accessToken": "eyJhbGciOiJIUzI1NiIs...", "user": { "email": "admin@prueba.local", "role": "admin" } }

curl http://localhost:3000/products -H "Authorization: Bearer <accessToken>"
```

Colecciones listas para usar con todos los casos (login, CRUD, filtros, 401, 403, 404, 409,
recuperación de contraseña):

- `docs/requests.http` para la extensión REST Client de VS Code o los clientes HTTP de JetBrains.
- `docs/postman_collection.json` para Postman o Insomnia. El login guarda el token en la colección.
- La documentación interactiva en http://localhost:3000/docs (botón **Authorize** con el token).

## 5. Recuperar la contraseña

El requerimiento pedía que soporte pudiera leer la contraseña de un usuario desde la base. Las
contraseñas se guardan con bcrypt y no se pueden leer, así que el usuario la recupera solo:

1. En el login, **¿Olvidaste tu contraseña?** → escribe su correo.
2. La respuesta es siempre la misma, exista o no el correo, para no revelar quién está registrado.
3. Le llega un enlace que vence en 30 minutos y sirve una sola vez. Con Docker, el correo se ve en
   **http://localhost:8025**.
4. Elige una contraseña nueva (mínimo 8 caracteres, con una letra y un número) y vuelve al login.

Detalles: en la base solo se guarda el hash SHA-256 del token; el enlace se consume con un único
`UPDATE` atómico, así que no se puede usar dos veces aunque lleguen dos peticiones a la vez; un mismo
usuario no recibe otro correo antes de 1 minuto. Límite conocido: los JWT que ya estaban emitidos
siguen sirviendo hasta que expiran (máximo 8 h).

## 6. Cómo verificar cada criterio de aceptación

Donde la implementación se aparta del texto del PDF, el motivo está en
[Supuestos y decisiones](#11-supuestos-y-decisiones).

### HU-01 · Estructura del catálogo y carga inicial

| # | Criterio | Cómo se cumple y cómo verificarlo |
|---|---|---|
| 1 | De una categoría, sus subcategorías; de una subcategoría, sus productos y su categoría | `GET /categories/LAC/subcategories` y `GET /subcategories/LAC-LEC/products` (devuelve subcategoría, categoría y productos). En el Front: filtros de categoría y subcategoría del listado |
| 2 | Un producto pertenece a una sola subcategoría | `products.subcategory_id NOT NULL` con llave foránea; la categoría sale de la subcategoría |
| 3 | Se cargan todas las filas | 113 productos + 6 filas pendientes + 1 duplicado exacto = 120. Pantalla **Advertencias** (admin) |
| 4 | Resumen de la carga | `docker compose logs seed` |
| 5 | Repetir la carga no duplica | `docker compose run --rm seed` → "Productos que ya existían (no se duplicaron): 113" |
| 6 | Existen admin y manager | Iniciar sesión con las credenciales de la sección 4 |

### HU-02 · Gestión de productos

| # | Criterio | Cómo se cumple y cómo verificarlo |
|---|---|---|
| 1 | Tabla con descripción, UPC, categoría, subcategoría, alta y modificación | http://localhost:3001/products |
| 2 | Detalle completo | Ícono del ojo → `/products/:id` |
| 3 | Id inexistente → 404 claro | `GET /products/9999` y `/products/99999999999` → 404 "El producto no existe." |
| 4 | UPC, categoría y subcategoría obligatorios (Front y API 400) | Guardar el formulario vacío; `POST /products` con `{}` → 400 con `fields` |
| 5 | UPC repetido no se guarda y se avisa rápido | Al salir del campo UPC, el Front consulta `GET /products?upcCode=` y muestra la alerta con enlace al producto existente; al guardar, la API responde 409 |
| 6 | Categoría y subcategoría desde listas; la subcategoría pertenece a la categoría | Selects dependientes; `POST /products` con `BEB` + `LAC-LEC` → 400 |
| 7 | Fechas y usuarios de auditoría registrados | Los pone el servidor y el formulario los muestra; ver el detalle tras editar |
| 8 | Eliminar con confirmación | Ícono de la papelera → diálogo de confirmación |
| 9 | Token en las peticiones de escritura | Va en `Authorization: Bearer` (lo pone el servidor de Next desde la cookie) |
| 10 | Error inesperado identificable por soporte | Mensaje genérico con **código de soporte**; el detalle está en `api/logs/app.log` con ese código |

### HU-03 · Autenticación

| # | Criterio | Cómo se cumple y cómo verificarlo |
|---|---|---|
| 1 | Login devuelve `{ accessToken }` con JWT HS256 y el rol | `POST /auth/login` (ejemplo en la sección 4) |
| 2 | Credenciales inválidas → 401 | "Credenciales incorrectas." para usuario inexistente y para contraseña incorrecta |
| 3 | Sin token o token inválido → 401 | `GET /products` sin `Authorization` |
| 4 | El Front guarda la sesión y la envía en cada petición | Cookie `httpOnly` (no visible para JavaScript); recargar la página mantiene la sesión |
| 5 | Manager no crea, edita ni elimina → 403 | `POST /products` con el token del manager |
| 6 | Cerrar sesión vuelve al login | Botón **Cerrar sesión** |

### HU-04 · Consulta con rol manager

| # | Criterio | Cómo se cumple y cómo verificarlo |
|---|---|---|
| 1-2 | Listado y detalle | Entrar como `manager@prueba.local` |
| 3 | No ve crear, editar ni eliminar | El listado y el detalle no muestran esas acciones; tampoco ve **Advertencias** |
| 4 | La API responde 403 si lo intenta | `POST`, `PATCH` o `DELETE` en `/products` con su token |

### Extras

| HU | Cómo verificarlo |
|---|---|
| E1 · Pruebas | `cd api && pnpm test` (Jest, 81 unitarias), `cd api && pnpm test:e2e` (25 de punta a punta contra PostgreSQL) y `cd web && pnpm test` (Vitest, 24) |
| E2 · Salud | `GET /health` → `{ status, api, database }`; es el healthcheck del servicio `api` en `docker-compose.yml` |
| E3 · Selección dependiente | En el formulario y en los filtros, al cambiar la categoría se recargan las subcategorías y se limpia la anterior |

## 7. Arquitectura

```
Navegador ──/api/* + cookie httpOnly──▶ Next.js (servidor) ──Authorization: Bearer──▶ NestJS ──▶ PostgreSQL
 (sin token,                             BFF: guarda la sesión,                       JWT, guards de rol,
  sin secretos)                          reenvía a la API                             reglas de negocio ──▶ SMTP
```

- **El navegador nunca ve el token ni un secreto.** Next.js funciona como BFF (backend for frontend):
  al iniciar sesión guarda el JWT en una cookie `httpOnly` y `SameSite=Lax`, y en cada petición lo
  reenvía a Nest en `Authorization: Bearer`. La única configuración del Front es `API_URL`, que se lee
  en el servidor de Next (no hay variables `NEXT_PUBLIC_*`).
- **Los secretos viven solo en la API** (`JWT_SECRET`, `DATABASE_URL`, credenciales SMTP).
- **Los permisos se aplican en la API**, con dos guards globales: `JwtAuthGuard` (401) y `RolesGuard`
  (403). El Front solo esconde los botones que el rol no puede usar.
- **Errores:** la API tiene un catálogo de errores (`api/src/common/errors/error-catalog.ts`). Cada
  código tiene un mensaje para el usuario en español y una descripción técnica interna. El cliente
  recibe `{ code, message, requestId, fields?, data? }`; el detalle técnico (stack, SQL) se escribe en
  `api/logs/app.log` junto al mismo `requestId`, que el Front muestra como "código de soporte".
- **Código en inglés, mensajes al usuario en español.**

### Modelo de datos

```
categories (code único)
   1 ─── N  subcategories (code único, category_id)
               1 ─── N  products (upc_code CHAR(12), subcategory_id, auditoría, warnings, deleted_at)
users (email único, password_hash bcrypt, role admin|manager)
   1 ─── N  password_reset_tokens (token_hash SHA-256, expires_at, used_at)
import_issues (filas del CSV que no pudieron ser producto, con el motivo)
```

La categoría de un producto sale de su subcategoría (no se guarda dos veces), así un producto no
puede quedar con una categoría que no corresponde a su subcategoría. El esquema se crea con
migraciones de TypeORM (`api/src/database/migrations`).

## 8. Endpoints

Documentación interactiva: **http://localhost:3000/docs**. Todas las fechas se reciben y devuelven en
UTC ISO 8601 (`2026-01-15T14:30:00Z`).

| Método | Ruta | Rol |
|---|---|---|
| POST | `/auth/login` | público |
| POST | `/auth/forgot-password` | público |
| POST | `/auth/reset-password` | público |
| GET | `/auth/me` | admin, manager |
| GET | `/products` (filtros opcionales `?categoryCode=&subCategoryCode=&upcCode=`) | admin, manager |
| GET | `/products/:id` | admin, manager |
| POST | `/products` | admin |
| PATCH | `/products/:id` | admin |
| DELETE | `/products/:id` | admin |
| GET | `/categories` | admin, manager |
| GET | `/categories/:categoryCode/subcategories` | admin, manager |
| GET | `/subcategories/:subCategoryCode/products` | admin, manager |
| GET | `/warnings` | admin |
| GET | `/health` | público |

El Front además ofrece **Descargar CSV** (`/api/export/products.csv` en el servidor de Next): el
catálogo actual con las mismas columnas del archivo original, para admin y manager.

Body de crear y editar: `{ "upcCode", "upcDescription", "categoryCode", "subCategoryCode" }`.

| Situación | Respuesta |
|---|---|
| Sin token o token inválido o expirado | 401 |
| Manager intenta crear, editar o eliminar | 403 |
| Producto, categoría o subcategoría que no existe | 404 |
| Falta `upcCode`, `categoryCode` o `subCategoryCode`, UPC sin 12 dígitos, subcategoría de otra categoría | 400 con `fields` |
| UPC que ya existe | 409 con `data.existingProductId` |
| Enlace de recuperación inválido, usado o vencido | 400 |
| Error inesperado | 500 con mensaje genérico y `requestId` |

## 9. Pruebas

```bash
cd api && pnpm test       # Jest, 81 pruebas unitarias
cd api && pnpm test:e2e   # Jest + supertest, 25 pruebas de punta a punta (necesita la base: docker compose up -d db)
cd web && pnpm test       # Vitest, 24 pruebas
```

Las pruebas **de punta a punta** levantan la aplicación real (guards, validación, filtro de errores,
TypeORM) contra un PostgreSQL de verdad: crean una base aparte (`productos_upc_e2e`, que se borra y
recrea en cada corrida, sin tocar los datos de desarrollo), corren las migraciones y la carga del CSV
y recorren la API por HTTP. Solo se reemplaza el envío de correos, para capturar el enlace de
recuperación. Cubren: la carga (113/6/1 y que repetirla no duplica), subcategorías y productos,
login (HS256, mismo 401 para usuario inexistente y contraseña incorrecta), token ausente o
falsificado (401), cabeceras de seguridad, listado y detalle con fechas ISO, 404 (incluido un id
fuera de rango), 403 del manager en crear, editar y eliminar, 400 por campos obligatorios, por
subcategoría de otra categoría y por auditoría enviada desde el cliente, 409 por UPC repetido,
crear, editar y borrado lógico (y reutilizar el UPC), advertencias solo para el admin, y la
recuperación de contraseña completa (misma respuesta para cualquier correo, enfriamiento, solo se
guarda el hash, enlace de un solo uso) y las respuestas a las llamadas escritas como en el PDF
(405 y aviso del token en el body). También verifican que ninguna respuesta de error traiga más
que `code`, `message`, `requestId`, `fields` y `data`.

- **API:** campos obligatorios, UPC único (409), subcategoría que no pertenece a la categoría,
  filtros, auditoría puesta por el servidor, borrado lógico, id fuera de rango (404), login (HS256,
  expiración de 8 h, mismo mensaje para usuario inexistente y contraseña incorrecta), guards (token
  falsificado, expirado, rol manager → 403), recuperación de contraseña (misma respuesta para
  cualquier correo, solo se guarda el hash, enlace usado o vencido → 400, enfriamiento) y la
  clasificación del CSV real fila por fila.
- **Web:** validación del formulario y de la contraseña nueva, exportación CSV (comillas, comas y
  fórmulas), origen público detrás de Docker o CloudFront y formato de fechas.

## 10. CI/CD

Dos workflows de GitHub Actions en `.github/workflows/`:

**`ci.yml`**, en cada push y pull request: lint, typecheck, pruebas y build de la API y la web;
pruebas de punta a punta de la API, migraciones y carga inicial (dos veces, para comprobar que no
duplica) contra un PostgreSQL real;
build de las dos imágenes Docker; y una verificación de que la web no usa secretos ni `NEXT_PUBLIC_*`.

**`deploy.yml`**, en cada push a una rama de ambiente:

| Rama | Ambiente |
|---|---|
| `develop` | development |
| `main` | staging |
| `production` | production |

Para cada ambiente: corre el CI, construye y sube las imágenes a Amazon ECR, **corre las migraciones
contra la base de ese ambiente antes de desplegar la API**, despliega la API y la web en ECS Fargate,
sube los estáticos de Next a S3 e invalida la caché de CloudFront.

**Hoy está en modo simulación:** si el ambiente no tiene `AWS_ROLE_ARN`, todos los pasos de AWS se
saltan y el run termina en verde con un aviso. Para que el despliegue y las migraciones corran solos
solo hay que crear los recursos y cargar las variables:

1. **En AWS**, por ambiente: una base RDS PostgreSQL, dos repositorios ECR (api y web), un cluster
   ECS con dos servicios Fargate, un bucket S3 para los estáticos, una distribución CloudFront
   (origen por defecto: el balanceador del servicio web; `/_next/static/*`: el bucket S3) y Amazon SES
   para los correos. `JWT_SECRET`, `DATABASE_URL`, `SMTP_USER` y `SMTP_PASSWORD` van en AWS Secrets
   Manager y la task definition los inyecta. La task de la API también recibe `WEB_ORIGIN` (la URL
   pública de CloudFront, usada en los enlaces de los correos), `SMTP_HOST`, `SMTP_PORT` y
   `MAIL_FROM`.
2. **Un rol de IAM con OIDC para GitHub Actions** (sin access keys de larga vida), con permisos para
   ECR, ECS, S3 y CloudFront, limitado a este repositorio y a la rama del ambiente.
3. **En GitHub → Settings → Environments**, crear `development`, `staging` y `production` (con
   aprobación manual en production) y en cada uno:

| Tipo | Nombre | Ejemplo |
|---|---|---|
| Variable | `AWS_ROLE_ARN` | `arn:aws:iam::123456789012:role/github-deploy-staging` |
| Variable | `AWS_REGION` | `us-east-1` |
| Variable | `ECR_API_REPOSITORY` / `ECR_WEB_REPOSITORY` | `upc-api` / `upc-web` |
| Variable | `ECS_CLUSTER` | `upc-staging` |
| Variable | `ECS_API_SERVICE` / `ECS_WEB_SERVICE` | `upc-api` / `upc-web` |
| Variable | `S3_STATIC_BUCKET` | `upc-staging-static` |
| Variable | `CLOUDFRONT_DISTRIBUTION_ID` | `E1ABCDEF2GHIJ` |
| Secret | `DATABASE_URL` | cadena de conexión de RDS, para el paso de migraciones |

El paso de migraciones necesita llegar a RDS: en producción se recomienda un runner dentro de la VPC
o lanzar la migración como `ecs run-task` con la misma imagen.

**Por qué CloudFront va delante de un contenedor y no de un sitio estático en S3:** el Front tiene
servidor (el BFF que maneja la cookie y llama a la API), así que no puede exportarse como HTML estático.
S3 solo sirve los archivos de `_next/static`.

## 11. Supuestos y decisiones

El correo aclara que las historias de usuario las redactó un Product Owner no técnico. Se respetó el
negocio en todo; los cambios técnicos de abajo corrigen requisitos que dejaban el sistema inseguro o
que se contradecían entre sí. Se decidió **no** ofrecer rutas compatibles con el contrato literal
(login por GET, secreto en un header, eliminar por GET): habrían reabierto las mismas
vulnerabilidades. La sección 6 indica cómo verificar cada criterio con la API actual.

Si alguien llama a la API como dice el PDF, recibe una respuesta que explica qué usar, sin ejecutar
la acción:

| Llamada del PDF | Respuesta |
|---|---|
| `GET /auth/login?username=…&password=…` | 405, `Allow: POST` y "Para iniciar sesión usa POST /auth/login con el usuario y la contraseña en el body…". No lee las credenciales |
| `GET /products/:id/delete` | 405, `Allow: DELETE` y "Para eliminar un producto usa DELETE /products/:id…". No elimina nada |
| Crear, editar o eliminar con el token en el body | 401 "Envía el token en el header Authorization: Bearer <token>, no en el body…" |
| Header `X-Jwt-Secret` | Se ignora: la API firma y valida solo con su propio secreto |

Los logs nunca guardan contraseñas ni tokens: si llegan en la URL o en un body inválido, se
reemplazan por `[REDACTED]` antes de escribir en `api/logs/app.log`.

### Seguridad

| El requerimiento pedía | Se hizo | Por qué |
|---|---|---|
| El Front envía el `JWT_SECRET` en `X-Jwt-Secret` y la API firma y valida con ese secreto | El secreto vive solo en la API; el header no existe | Cualquiera podía firmar un token de admin con el secreto que quisiera y la API lo aceptaba |
| `NEXT_PUBLIC_JWT_SECRET` en el Front | El Front solo conoce `API_URL`, en su servidor | Las variables `NEXT_PUBLIC_*` terminan en el JavaScript que descarga el navegador |
| Contraseñas que soporte pueda leer desde la base | Hash bcrypt y recuperación por correo con enlace de un solo uso (sección 5) | Una filtración de la base expondría las contraseñas, que la gente reutiliza en otros servicios |
| Token que no expira | Expira a las 8 h (una jornada), igual que la cookie | Un token robado serviría para siempre y no se podría revocar |
| Token en `localStorage` | Cookie `httpOnly` puesta por el servidor de Next | Un XSS puede leer `localStorage`; una cookie `httpOnly`, no |
| Login `GET /auth/login?username=&password=` | `POST /auth/login` con body | La contraseña en la URL queda en logs, historial y proxies |
| El 401 dice si el usuario no existe o la contraseña está mal | Siempre "Credenciales incorrectas" | Evita revelar qué correos existen |
| Token en el body al crear, editar o eliminar | Siempre en `Authorization: Bearer` | Un solo mecanismo; los bodies suelen terminar en logs |
| Eliminar con `GET /products/:id/delete` | `DELETE /products/:id` | Un GET no debe cambiar datos: un enlace o un prefetch podría borrar productos |
| Errores con el mensaje técnico completo | Mensaje claro en español + código de soporte; el detalle va a `api/logs/app.log` | El detalle técnico expone SQL, rutas y tablas, y al usuario no le sirve |
| CORS abierto a cualquier origen | La API solo recibe llamadas del servidor de Next | El navegador nunca llama a la API directamente |
| Carga inicial como endpoint sin token | Comando (`pnpm seed` o el servicio `seed`) | Un endpoint público permitiría relanzar la carga desde internet |
| Incluir `.env` en el repositorio | Se incluye, con valores ficticios de desarrollo | El evaluador levanta el proyecto sin configurar nada y no se publica ningún secreto real |

No se agregó rate limit al login: es un sistema interno y el login no da pistas sobre qué falló. La
recuperación de contraseña sí tiene un enfriamiento de 1 minuto por usuario, para que no se pueda
usar para llenar un buzón.

### Negocio y datos

| Tema | Decisión |
|---|---|
| UPC como campo numérico | Se guarda como `CHAR(12)` con una restricción de solo dígitos. Un número pierde los ceros a la izquierda: `010433218194` (Id 102) quedaría igual a `10433218194` (Id 103). Con índice, buscar texto es igual de rápido |
| Cargar todas las filas tal como vienen, con UPC único y subcategoría coherente | Las dos cosas no caben juntas con este CSV. Las filas válidas entran al catálogo; las que tienen datos incompletos entran **con advertencias**; las que romperían una regla fija quedan como **filas pendientes**. El admin ve ambas en la pantalla *Advertencias*. Ninguna fila se pierde |
| Productos con advertencias (7) | Sin descripción (111), dígito verificador inválido (106), categoría vacía o distinta a la de la subcategoría (112, 113: se toma la de la subcategoría), fecha imposible o en otro formato (115, 116: queda vacía), fecha de modificación anterior a la de alta (117). Al editarlos y corregirlos, la advertencia desaparece |
| Filas pendientes (6) | UPC repetido (101 tiene el mismo UPC que 9), UPC que no son 12 dígitos (103, 104 en notación científica, 105 con una letra O), sin subcategoría (114), columnas corridas por una coma sin comillas (118) |
| Fila idéntica repetida (Id 2) | Se carga una vez y la repetición se ignora |
| Códigos en minúscula (`lac`, `lac-yog`) y espacios alrededor del UPC | Se normalizan |
| Nombres de categorías y subcategorías | El CSV solo trae códigos; los nombres (Lácteos, Leches…) se dedujeron de los productos |
| Repetir la carga | El CSV es la carga inicial. Después, la base de datos es la fuente de verdad y el CSV queda como respaldo. Relanzar la carga no pisa ediciones ni revive productos eliminados |
| UPC repetido al crear o editar | El PDF pedía que el Front descargue todo el listado para revisarlo. En su lugar, al completar el campo el Front consulta solo ese código (`GET /products?upcCode=`) y avisa con un enlace al producto existente; la base no permite dos productos activos con el mismo UPC y la API responde 409 como garantía final |
| Auditoría (DateAdded, UpdatedDate, AddedBy, ModifiedBy) | La pone el servidor con la hora actual y el usuario del token. El Front la muestra pero no la envía; si la envía, la API responde 400 |
| AddedBy y ModifiedBy | Los del CSV son alias (`jlopez`); los nuevos son el correo del usuario. Se guardan tal cual |
| Eliminar | Borrado lógico (`deleted_at`, `deleted_by`). Para el usuario el producto desaparece igual, pero si alguien se equivoca la información sigue en la base. Un UPC eliminado se puede volver a usar |
| PUT o PATCH | `PATCH` |
| Id de la API | El `id` del producto es el de la base; el `Id` del CSV se guarda como `source_id` porque en el archivo hay ids repetidos (2 y 50) |

## 12. Estructura del repositorio

```
api/                     NestJS
  src/common/            errores, guards, decoradores, logger, utilidades (UPC, fechas)
  src/database/          data source, migraciones, seed
  src/modules/           auth, users, mail, catalog, products, import, warnings, health
web/                     Next.js
  app/(app)/             pantallas con sesión: productos, detalle, formulario, advertencias
  app/login, forgot-password, reset-password
  app/api/               BFF: login, logout, recuperación, exportación CSV y proxy a la API
  lib/                   validaciones, CSV, formato; lib/server/ (sesión y cliente de la API, solo servidor)
docs/                    colecciones de peticiones (.http y Postman)
data/productos.csv       respaldo de la carga inicial
ia/                      uso de inteligencia artificial en la prueba
.github/workflows/       CI y despliegue
docker-compose.yml
```
