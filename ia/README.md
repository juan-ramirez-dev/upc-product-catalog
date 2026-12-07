# Uso de inteligencia artificial

## Herramientas

| Herramienta | Uso |
|---|---|
| **Claude Code** (app de escritorio de Claude), modelos Claude Opus 5.5 y luego Claude Sonnet 5.5 | Toda la prueba: leer el correo y el PDF, analizar el CSV, planear, escribir el código, probarlo y escribir esta documentación |
| Conector de Gmail en Claude | Leer el correo de la prueba |
| Navegador integrado de Claude Code | Probar el Front (login, listado, formulario, roles, recuperación de contraseña) contra la API real |

No usé Copilot, ChatGPT ni Cursor.

## Cómo trabajé

La IA fue un par técnico, no un generador ciego. El orden fue deliberado:

1. **Entender antes de escribir.** Le pedí un resumen del correo y del PDF, y que me explicara el
   negocio (qué es un UPC, para qué sirve el catálogo) sin código. Analizó el CSV fila por fila y
   encontró los datos sucios antes de diseñar nada.
2. **Revisar el requerimiento con criterio.** Le pedí la lista de requisitos técnicos con
   vulnerabilidades o mal planteados (`planes/02-requisitos-problematicos.md`) y **decidí punto por
   punto** cuáles corregir y cómo (`planes/03-decisiones.md`).
3. **Planear con horarios** contra la hora de entrega y siguiendo las convenciones de mis proyectos
   NestJS y Next.js (`planes/04-plan-de-desarrollo.md`).
4. **Construir por partes**, con un commit por funcionalidad, probando cada parte: pruebas con `curl`
   de todos los endpoints y casos de error, prueba de la carga dos veces, prueba en el navegador con
   los dos roles, y el stack completo en Docker desde una base vacía.
5. **Autoevaluar y mejorar.** Después de publicar le pedí que calificara la prueba con los criterios
   del PDF, siendo objetiva, y mejoramos cada punto débil con un commit por mejora
   (`planes/05-autoevaluacion-y-mejoras.md`). En la recalificación, la IA señaló que todas las
   pruebas eran unitarias; le pedí pruebas de punta a punta contra PostgreSQL, que ahora corren en
   el CI.

## Qué acepté, qué modifiqué y qué descarté

### Lo que decidí yo y la IA ejecutó

- **Arquitectura BFF**: Next.js llama a su propio backend y ese backend llama a Nest. Cookies, JWT y
  secretos siempre del lado del servidor; el Front solo conoce la URL del backend. Fue mi decisión
  antes de que la IA propusiera nada.
- **Mensajes en español, código en inglés.**
- **Catálogo de errores**: cada error con un mensaje para la UI y un significado técnico interno, y el
  detalle completo solo en un archivo de logs. La IA lo implementó con un `requestId` que une la
  respuesta del cliente con la línea del log.
- **Seed en vez de endpoint** para la carga inicial, y la base como fuente de verdad después de la
  carga (el CSV queda como respaldo).
- **Alerta de UPC repetido con enlace al producto existente.**
- **Borrado lógico**, para que un error al eliminar no haga perder información.
- **Docker para que funcione en cualquier computador, y CI/CD simulado a AWS** con migraciones por
  ambiente.
- **No implementar el contrato literal del PDF** (login por GET, secreto en un header, eliminar por
  GET), ni siquiera como rutas opcionales: mantener lo seguro y documentar en el README cómo
  verificar cada criterio de aceptación.

### Propuestas de la IA que acepté

- Bcrypt, JWT de 8 h, cookie `httpOnly`, login por `POST`, `DELETE` real, CORS cerrado, auditoría
  puesta por el servidor, UPC como `CHAR(12)` (el CSV prueba que como número se pierden ceros).
- Mensaje único "Credenciales incorrectas" (yo lo había pedido; la IA agregó comparar contra un hash
  ficticio cuando el usuario no existe, para que el tiempo de respuesta no lo delate).
- Índice único de UPC solo entre productos activos, para poder reutilizar el UPC de un producto
  eliminado.
- Credenciales de AWS por OIDC en lugar de access keys guardadas en GitHub, y que el deploy pase en
  verde en "modo simulación" cuando no hay recursos de AWS configurados.
- Front en AWS como contenedor detrás de CloudFront (y no sitio estático en S3), porque el BFF
  necesita servidor.

### Propuestas de la IA que modifiqué

- **Advertencias de datos.** Mi idea fue cargar todos los datos y tener un lugar donde ver los que no
  están bien. La IA mostró que 6 filas no pueden ser productos sin romper reglas que yo mismo había
  decidido (UPC único y de 12 dígitos, subcategoría obligatoria) y propuso dos grupos: productos con
  advertencias y filas pendientes. Lo acepté así.
- **El `.env`.** La IA quería subirlo con valores de desarrollo; yo pedí valores ficticios. Quedó con
  valores ficticios que además funcionan en local, para que el evaluador no tenga que configurar nada.
- **Recuperar la contraseña.** La IA propuso un comando para que soporte asignara una contraseña
  nueva. Elegí recuperación completa por correo (enlace de un solo uso que vence en 30 minutos) y una
  bandeja de prueba en Docker para que se pueda probar sin configurar nada.

### Propuestas de la IA que descarté

- **Rate limit en el login.** Es un sistema interno y el login no da pistas sobre qué falló; no
  justificaba la complejidad.

### Extras que pedí y no estaban en el PDF

- **Botón "Descargar CSV"** con el catálogo actual, como respaldo de lo que ya vive en la base. Lo
  genera el servidor de Next usando la sesión, así que respeta la autenticación como cualquier otra
  consulta.

### Correcciones durante el desarrollo

La IA cometió errores que se detectaron probando, no leyendo:

- Instaló `@nestjs/jwt`, `@nestjs/typeorm` y `@nestjs/config` en versión 12, que solo vienen como ESM:
  funcionaban en Node 20.19 pero Jest no podía cargarlas y en un Node 20 más viejo la API no
  arrancaba. Se bajaron a las versiones CommonJS que corresponden a Nest 11.
- La primera versión del Front tenía una fuente sin definir (salía con serifa) y textos de
  advertencias cortados en la tabla; se vio en el navegador y se corrigió.
- Dentro de Docker, las redirecciones de Next usaban el host interno del contenedor; se cambió a los
  headers `Host` y `X-Forwarded-*`.
- En la autoevaluación encontró que un id fuera del rango de la base (`/products/99999999999`)
  respondía 500; ahora responde 404 y tiene prueba.
- Las imágenes y el CI usaban Node 20, que ya no tiene soporte; se pasaron a Node 22 LTS.
- El valor de `MAIL_FROM` sin comillas rompía el `.env` al cargarlo desde la shell; se entrecomilló.
- Al revisar qué quedaba con la lectura literal del PDF, encontró que una llamada como
  `GET /auth/login?password=…` dejaba la contraseña en el log de errores (justo lo que evitamos al
  pasar el login a POST). Ahora los logs reemplazan contraseñas y tokens por `[REDACTED]`, y esas
  llamadas reciben un 405 que explica la ruta segura.

## Contenido de esta carpeta

```
ia/
  README.md                              este resumen
  prompts/README.md                      mis prompts en versión estructurada, en orden, y qué hizo la IA
  planes/01-negocio-y-alcance.html       explicación del negocio y del alcance (abrir en el navegador)
  planes/02-requisitos-problematicos.md  requisitos inseguros o contradictorios y hallazgos del CSV
  planes/03-decisiones.md                mi decisión sobre cada punto
  planes/04-plan-de-desarrollo.md        plan técnico, fases y horarios
  planes/05-autoevaluacion-y-mejoras.md  calificación con los criterios del PDF y plan de mejoras
  conversaciones/extractos.md            fragmentos de las respuestas de la IA y qué hice con cada uno
```
