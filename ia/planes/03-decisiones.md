# Decisiones sobre los requisitos del PDF

Registro para `ia/planes/` y para la sección "Supuestos y decisiones" del README.
Numeración = lista de requisitos problemáticos revisada el 2026-12-07. Todas confirmadas por Juan.

| # | El PDF pide | Decisión |
|---|---|---|
| 1 | La API firma y valida con el secreto que envía el Front (`X-Jwt-Secret`) | Todos los secretos viven solo en Nest. Next (servidor) y Nest se comunican entre sí; el header no existe |
| 2 | `NEXT_PUBLIC_JWT_SECRET` | El Front no tiene secretos; solo la URL del backend, en el servidor de Next |
| 3 | Contraseñas legibles desde la base | Hash bcrypt |
| 4 | Token que nunca expira | Expira a las 8 h; la cookie también |
| 5 | Logout solo en el Front | Logout borra la cookie en el servidor de Next |
| 6 | Token en localStorage | Cookie httpOnly puesta por el servidor de Next |
| 7 | Login por GET con credenciales en la URL | `POST` con body |
| 8 | 401 que distingue usuario inexistente o contraseña mala | Siempre "Credenciales incorrectas" |
| 9 | (faltante) rate limit en login | No se implementa: sistema interno y el login no da pistas |
| 10 | Eliminar con `GET /products/:id/delete` | `DELETE /products/:id` con guard de rol admin |
| 11 | Token en el body al crear, editar o eliminar | Siempre `Authorization: Bearer`; guards de JWT y rol en todo |
| 12 | Errores con el detalle técnico completo | Catálogo de errores: cada código tiene un mensaje para la UI (español) y un significado técnico interno. El detalle va a un archivo de log con id de solicitud. Nunca llega al Front |
| 13 | CORS abierto | Nest solo acepta al servidor de Next |
| 14 | El Front envía las fechas y usuarios de auditoría | Los pone el servidor |
| 15 | Carga como endpoint `/load` sin token | Comando `seed`, sin exposición HTTP |
| 16 | `.env` en el repo | Variables con valores ficticios de desarrollo que funcionan en local |
| 17 | UPC numérico | `CHAR(12)` |
| 18 | Cargar todas las filas tal como vienen | Productos con advertencias (entran al catálogo) + filas pendientes (no caben en las reglas fijas). Pantalla de Advertencias para el admin |
| 19 | La carga se puede repetir sin duplicar | El seed es solo la carga inicial; luego la base es la fuente de verdad y el CSV queda como respaldo. El seed sigue siendo idempotente. Extra opcional: botón "Descargar CSV" |
| 20 | El Front descarga todo el listado para revisar el UPC | La base no permite UPC repetido; la API responde 409 y el Front muestra una alerta con enlace al producto existente |
| 21 | PUT o PATCH | `PATCH` |
| 22 | AddedBy y ModifiedBy en formatos distintos (alias vs correo) | Se guardan tal cual; no es un error grave |
| 23 | Borrado físico | Borrado lógico (`deleted_at`, `deleted_by`): si alguien se equivoca, la información sigue estando |

## Agregadas después (no estaban en el PDF)

| Tema | Decisión |
|---|---|
| Docker | Todo el proyecto (db, api, seed, web) levanta con `docker compose up --build` en cualquier computador |
| CI/CD | GitHub Actions: CI en cada push; CD simulado a AWS por rama (develop → development, main → staging, production → production) con migraciones antes de desplegar la API. Sin secretos configurados, el deploy se salta sin fallar. El README explica qué crear para activarlo |
| Front en AWS | CloudFront delante de un contenedor de Next (ECS Fargate) y estáticos en S3, porque el BFF necesita servidor y no puede ser un sitio estático |
| Credenciales de AWS | OIDC con un rol de IAM, sin access keys de larga vida en GitHub |
