# Prompts utilizados

Toda la prueba se hizo en una sola conversación con Claude Code (app de escritorio).

> **Nota sobre el formato.** Los mensajes originales los dicté por voz, así que eran largos y
> conversacionales. Aquí están redactados en forma estructurada (objetivo, contexto, decisiones,
> tarea y restricciones) **sin cambiar su intención ni las decisiones que contienen**. Se omiten las
> interacciones triviales: "continuar", preguntas de consulta rápida y respuestas de sí o no a
> preguntas de la IA. Después de cada prompt, en **Resultado**, está lo que hizo la IA.

---

## 1. Análisis de la prueba

**Objetivo:** entender exactamente qué se pide antes de planear.

**Contexto:** recibí por correo una prueba técnica para desarrollador full-stack. El paquete trae un
PDF con las historias de usuario, un CSV de productos, un `docker-compose.yml` y un `.env.example`.

**Tarea:**
- Lee el correo y el paquete completo.
- Resume qué hay que construir, el stack obligatorio, los entregables, el plazo y los criterios de
  evaluación con sus pesos.
- Señala los requisitos que parezcan riesgosos o contradictorios y los problemas de calidad del CSV.

**Restricciones:** no escribas código ni plan todavía.

**Resultado:** resumen de la prueba y del CSV, analizado fila por fila, con una primera lista de
requisitos sospechosos y de datos sucios.

---

## 2. Arquitectura y alcance funcional

**Objetivo:** fijar la arquitectura y entender el negocio sin agregar alcance.

**Decisiones:**
- Un solo repositorio: `api/` (NestJS), `web/` (Next.js) y un README que explique cómo levantar ambos.
- Seguir las convenciones de mis proyectos NestJS y Next.js existentes.
- Patrón BFF: el navegador solo habla con el servidor de Next, y ese servidor llama a Nest. JWT,
  cookies y secretos siempre del lado del servidor.
- Variables de entorno solo en el backend; el Front solo conoce la URL de la API.
- Contraseñas con hash; un login fallido responde siempre "Credenciales incorrectas".
- Mensajes al usuario en español; código, carpetas y archivos en inglés.
- Errores con mensajes claros para la UI, nunca el detalle técnico.

**Tarea:** crea un artifact que explique el negocio (qué es un UPC y cómo se organiza el catálogo) y
las funcionalidades exactas que pide la prueba, por rol.

**Restricciones:** nada que el PDF no pida.

**Resultado:** `../planes/01-negocio-y-alcance.html`.

---

## 3. Revisión crítica de los requisitos

**Objetivo:** detectar lo que el PDF pide mal antes de implementarlo.

**Tarea:**
- Lista los requisitos técnicos con vulnerabilidades o mal planteados.
- Para cada uno: qué pide el PDF, cuál es el problema y qué propones.
- Ordénalos por gravedad.

**Resultado:** `../planes/02-requisitos-problematicos.md` (23 puntos).

---

## 4. Decisiones sobre los requisitos

**Objetivo:** cerrar cada punto de la revisión.

**Decisiones:**
- Secretos solo en Nest; Next y Nest se comunican servidor a servidor.
- Bcrypt; JWT de 8 h en cookie `httpOnly`; el logout borra la cookie.
- Login por `POST` con body. Sin rate limit: es un sistema interno y el login no da pistas.
- `DELETE` real; guards de JWT y de rol en todas las rutas; token siempre en `Authorization`.
- Catálogo de errores: cada código con un mensaje para la UI y un significado técnico interno; el
  detalle completo solo en un archivo de log.
- CORS solo para nuestro backend; auditoría puesta por el servidor; `.env` con valores ficticios;
  UPC como `CHAR(12)`.
- CSV: cargar todos los datos posibles y tener un lugar donde ver lo que está incompleto
  (advertencias).

**Tarea:** explícame con ejemplos los puntos 15, 19, 20, 22 y 23, que no me quedaron claros.

**Resultado:** explicaciones con ejemplos (ver `../conversaciones/extractos.md`) y la propuesta de
dividir las advertencias en productos con advertencias y filas pendientes.

---

## 5. Cierre de decisiones y plan

**Objetivo:** terminar de decidir y planear contra la hora de entrega.

**Decisiones:**
- La carga inicial es un comando (seed), no un endpoint. Después, la base es la fuente de verdad y
  el CSV queda como respaldo. Opcional: un botón para descargar el catálogo en CSV.
- UPC repetido: validar el código y mostrar una alerta con enlace al producto existente.
- `AddedBy` y `ModifiedBy` con formatos distintos: aceptable.
- Borrado lógico, para no perder información si alguien se equivoca.
- Advertencias en dos grupos, como propusiste.

**Tarea:**
- Registra todas las decisiones.
- Arma el plan de desarrollo con fases y horarios hasta la entrega.

**Resultado:** `../planes/03-decisiones.md` y `../planes/04-plan-de-desarrollo.md`.

---

## 6. Docker, CI/CD e implementación

**Objetivo:** que funcione en cualquier computador y que el despliegue esté pensado.

**Decisiones:**
- Todo el proyecto levanta con Docker.
- CI/CD con GitHub Actions: Front detrás de CloudFront, API en AWS, migraciones automáticas en cada
  despliegue a desarrollo, staging y producción.
- Las credenciales viven como secretos de GitHub y AWS; en el repositorio el pipeline queda en modo
  simulación.

**Tarea:**
- Implementa el plan completo con commits incrementales (Conventional Commits).
- Explica en el README qué configurar para que el despliegue y las migraciones corran solos.

**Resultado:** API, web, Docker y CI/CD, probados con `curl`, en el navegador con los dos roles y
desde un clon limpio.

---

## 7. Publicación

**Objetivo:** entregar con un historial claro.

**Tarea:**
- Crea el repositorio público y sube el código.
- Antes, revisa que el historial sea limpio y fácil de seguir y que no haya información privada.
- Deja como borrador, sin enviar, la respuesta al correo con el enlace.

**Resultado:** antes de publicar, encontró y quitó de un plan referencias a proyectos privados.
Publicó el repositorio y esperó a que el CI terminara en verde.

---

## 8. Autoevaluación

**Objetivo:** saber dónde estamos según los criterios reales.

**Tarea:**
- Califica la prueba de forma objetiva con los criterios y pesos del correo.
- Separa dos escenarios: si evalúan el criterio o si evalúan el texto literal del PDF.
- Lista los puntos débiles.

**Resultado:** `../planes/05-autoevaluacion-y-mejoras.md` (entre 78 y 94 puntos antes de las mejoras).

---

## 9. Mejoras

**Objetivo:** cerrar los puntos débiles sin ensuciar el historial.

**Decisiones:**
- Mantener la API segura y documentar cómo verificar cada criterio; no implementar el contrato
  literal del PDF.
- Recuperación de contraseña por correo, con una bandeja de prueba en Docker (la IA había propuesto
  un comando para soporte).

**Tarea:** corrige todos los puntos débiles, un commit por mejora.

**Restricciones:** no reescribir el historial ya publicado.

**Resultado:** recuperación de contraseña, filtros, aviso previo de UPC repetido, Swagger, pruebas
de la web, Node 22 y la corrección de un error 500 con ids fuera de rango.

---

## 10. Pruebas de punta a punta

**Objetivo:** cubrir la capa HTTP completa, no solo la lógica.

**Tarea:**
- Agrega pruebas e2e de la API contra PostgreSQL real: login, 401, 403, CRUD, 409 y recuperación de
  contraseña.
- Córrelas en el CI.

**Resultado:** pruebas con supertest sobre una base aparte que se recrea en cada corrida, incluidas
en el CI.

---

## 11. Riesgos de la lectura literal

**Objetivo:** saber qué queda si evalúan el PDF al pie de la letra.

**Tarea:**
- Identifica qué queda pendiente en ese escenario.
- Corrige lo que sea un defecto real.

**Restricciones:** sin reabrir las vulnerabilidades que ya decidimos cerrar.

**Resultado:** encontró que una llamada como `GET /auth/login?password=…` dejaba la contraseña en el
log. Ahora los logs la ocultan y esas llamadas reciben un 405 que explica la ruta segura.

---

## 12. Documentación del uso de IA

**Objetivo:** que `ia/` muestre el proceso con claridad.

**Tarea:**
- Resume en un artifact qué contiene la carpeta `ia/`.
- Reescribe mis mensajes como prompts estructurados con la misma intención, indicando que fueron
  dictados por voz.

**Resultado:** este archivo.
