# Autoevaluación y plan de mejoras

Después de publicar el repositorio le pedí a la IA que calificara la prueba "siendo 100% objetiva",
con los mismos criterios y pesos del PDF. Este es su resultado y el plan que salió de ahí.

## Autoevaluación (antes de las mejoras)

| Criterio | Peso | Si premian el criterio | Si revisan el texto literal del PDF |
|---|---|---|---|
| Funcionalidad obligatoria | 30 | 28 | 19 |
| Historial de commits | 15 | 13 | 13 |
| Uso de IA en `ia/` | 15 | 13 | 13 |
| Calidad de código y arquitectura | 15 | 13 | 13 |
| Validaciones y manejo de errores | 10 | 9 | 7 |
| README y facilidad para levantar | 5 | 5 | 5 |
| Extras | 10 | 10 | 10 |
| **Total** | **100** | **91–94** | **78–82** |

Puntos débiles que encontró: la recuperación de contraseña no existía aunque el README la mencionaba;
HU-01 #1 (de una subcategoría, sus productos) no tenía endpoint ni pantalla; HU-02 #5 solo avisaba
del UPC repetido al guardar; un id fuera del rango de la base respondía 500; el controller de
advertencias consultaba la base sin un servicio; el borrado hacía dos escrituras; no había Swagger;
la web no tenía pruebas; en `ia/` faltaban extractos de las respuestas.

## Mis decisiones

- **Contrato literal del PDF:** mantener la API segura y documentar cómo verificar cada criterio. No
  agregar rutas compatibles (login por GET, secreto en un header, eliminar por GET).
- **Recuperar la contraseña:** la IA propuso un comando para soporte; elegí recuperación completa por
  correo, con una bandeja de prueba (Mailpit) en Docker.
- **Commits:** cada mejora en su propio commit, sin reescribir lo que ya estaba publicado.

## Plan aprobado

### Cambios, en el orden de los commits

1. **`fix(api)`: id de producto fuera de rango responde 404.**
   - Reemplazar el `ParseIntPipe` de `api/src/modules/products/products.controller.ts` (`ProductId`)
     por un pipe que acepte solo enteros entre 1 y 2147483647. Cualquier otro valor lanza
     `PRODUCT_NOT_FOUND`.
   - Prueba unitaria del pipe con `abc`, `-5`, `0` y `99999999999`.

2. **`refactor(api)`: servicio de advertencias y borrado lógico en una sola escritura.**
   - Crear `WarningsService` en `api/src/modules/warnings/` y dejar el controller delgado.
   - En `ProductsService.remove`, un solo `update(id, { deletedAt: new Date(), deletedBy })` en vez
     de `update` seguido de `softDelete`. Ajustar `products.service.spec.ts`.

3. **Recuperación de contraseña por correo** (decisión de Juan). Reemplaza el requisito de que
   soporte "lea" la contraseña: ahora el usuario la restablece solo. Va en tres commits.

   **3a. `feat(auth)`: endpoints de recuperación con token de un solo uso.**
   - Migración nueva `password_reset_tokens`: `id`, `user_id` (FK a users, ON DELETE CASCADE),
     `token_hash` (SHA-256, único), `expires_at`, `used_at`, `created_at`.
   - `POST /auth/forgot-password { email }` (público). **Siempre** responde 202 con el mismo mensaje
     ("Si el correo está registrado, te enviamos un enlace…"), exista o no el usuario, para no revelar
     qué correos existen. Si existe: genera 32 bytes aleatorios, guarda solo su hash, expira en
     30 minutos y envía el enlace `${WEB_ORIGIN}/reset-password?token=…`. Si ya pidió uno hace menos
     de 1 minuto, no envía otro (evita que lo usen para llenar un buzón). Así no hace falta un rate limit.
   - `POST /auth/reset-password { token, password }` (público). Busca por hash; si no existe, expiró
     o ya se usó → 400 `AUTH_RESET_TOKEN_INVALID` ("El enlace no es válido o expiró. Solicita uno
     nuevo."). Contraseña: mínimo 8 caracteres, con al menos una letra y un número (400 con
     `fields`). En una transacción: guarda el nuevo hash bcrypt, marca el token como usado e invalida
     los demás tokens del usuario.
   - `MailService` en `api/src/modules/mail/` con `nodemailer` (CommonJS) y la configuración
     `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` en `config/configuration.ts`. Correo en español, en texto
     y HTML. Si el envío falla se registra en el log con el `requestId` y el usuario ve la misma
     respuesta 202.
   - Extraer `hashPassword` a `api/src/modules/users/password.ts` y reutilizarlo en el seed.
   - Pruebas: misma respuesta para correo existente e inexistente (y sin envío en el segundo caso),
     solo se guarda el hash del token, token expirado o usado → 400, contraseña débil → 400, el
     cambio actualiza el hash y consume el token, el enfriamiento de 1 minuto.
   - Límite aceptado y documentado: los JWT ya emitidos siguen siendo válidos hasta que expiran
     (máximo 8 h) después de cambiar la contraseña.

   **3b. `feat(docker)`: servidor de correo de prueba.**
   - Servicio `mailpit` en `docker-compose.yml` (SMTP en 1025, bandeja web en
     http://localhost:8025). La API apunta a `mailpit:1025`. En `.env`, `SMTP_HOST=localhost` para
     correr sin Docker.

   **3c. `feat(web)`: pantallas de "olvidé mi contraseña" y "nueva contraseña".**
   - Enlace "¿Olvidaste tu contraseña?" en el login.
   - `/forgot-password`: formulario de correo y el mensaje genérico al enviar.
   - `/reset-password?token=…`: nueva contraseña y confirmación, con la misma validación en el Front
     (va a `web/lib/password-validation.ts` para probarla en el paso 8). Al terminar, redirige al
     login con "Tu contraseña se actualizó. Inicia sesión."
   - Rutas del BFF `app/api/auth/forgot-password` y `app/api/auth/reset-password`, que llaman a Nest
     sin token. Excluir las dos páginas del `matcher` de `middleware.ts`.

4. **`feat(api)`: consultar una subcategoría con su categoría y sus productos, y filtrar productos.**
   - `GET /subcategories/:subCategoryCode/products` → `{ subcategory, category, products }` (admin y
     manager). Va en `CatalogModule` y usa `toProductResponse`.
   - `GET /products?categoryCode=&subCategoryCode=&upcCode=` con un DTO de query validado. El filtro
     por `upcCode` sirve para el aviso previo del paso 6.
   - Pruebas del servicio para los filtros y la subcategoría inexistente (404).

5. **`feat(web)`: filtros por categoría y subcategoría en el listado.**
   - Agregar selects de categoría y subcategoría (dependientes) sobre la tabla de
     `web/app/(app)/products/page.tsx`. Los filtros viven en la URL (`?categoryCode=&subCategoryCode=`)
     y la página los pasa a la API. Reutilizar el patrón de `components/product-form.tsx`.

6. **`feat(web)`: avisar del UPC repetido antes de enviar el formulario.**
   - Al salir del campo UPC con 12 dígitos, `product-form.tsx` consulta
     `/api/products?upcCode=...` y muestra la misma alerta con enlace que ya usa el 409. El 409 de la
     API se mantiene como garantía final.

7. **`feat(api)`: documentación Swagger en `/docs` fuera de producción.**
   - `@nestjs/swagger` 11 (CommonJS, igual que el resto de Nest 11), plugin del CLI en
     `nest-cli.json` para leer los DTO, `ApiTags` y `ApiBearerAuth` en los controllers.
     Se monta solo si `NODE_ENV !== 'production'`.

8. **`test(web)`: pruebas con Vitest de la lógica del Front.**
   - Extraer la validación del formulario a `web/lib/product-validation.ts` y el armado del CSV a
     `web/lib/csv.ts`.
   - Probar: validación de campos obligatorios y del UPC, el escape de celdas del CSV (comillas,
     comas y fórmulas), `publicOrigin` y `formatDate`.
   - Script `test` en `web/package.json`.

9. **`ci`: acciones con Node 24 y pruebas de la web.**
   - Subir a las últimas versiones mayores, que ya revisé: `actions/checkout@v7`,
     `actions/setup-node@v7`, `pnpm/action-setup@v6`, `docker/setup-buildx-action@v4`,
     `docker/build-push-action@v7`, `aws-actions/configure-aws-credentials@v6`. `amazon-ecr-login`
     sigue en `@v2`.
   - Agregar `pnpm test` al job de la web.

10. **`docs`: cómo verificar cada criterio de aceptación y una colección de peticiones.**
    - En el README, una tabla HU-01 a HU-04 y los extras: criterio, cómo se cumple y cómo
      verificarlo (pantalla o petición). Donde nos desviamos del PDF, enlace a "Supuestos y decisiones".
    - `docs/requests.http` y `docs/postman_collection.json` con nuestro contrato: login, listado,
      filtros, detalle, crear, editar, eliminar, 401, 403, 404, 409 y health.
    - Secciones nuevas: recuperar la contraseña (y dónde ver el correo: http://localhost:8025),
      Swagger y filtros. En CI/CD, las variables `SMTP_*` y `MAIL_FROM` (en AWS, Amazon SES por SMTP).
      Actualizar el conteo de pruebas y la tabla de supuestos (punto 3 del PDF).

11. **`docs(ia)`: extractos de la conversación y los prompts finales.**
    - `ia/conversaciones/extractos.md` con extractos curados de las respuestas de la IA: el resumen
      inicial, la explicación de los puntos 15, 19, 20, 22 y 23, la autoevaluación y este plan.
      **Sin datos privados:** ni correos, ni nombres de otros proyectos, ni rutas locales.
    - Agregar a `ia/prompts/README.md` los prompts 8 a 11 (usuarios, crear el repo, calificar,
      mejorar). Agregar a `ia/README.md` el bug del id fuera de rango en "Correcciones" y la decisión
      de no implementar el contrato literal.

### Verificación

- API: `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm build`. Web: `pnpm lint`,
  `pnpm typecheck`, `pnpm test` y `pnpm build`.
- Smoke test con `curl` (`scratchpad/smoke.sh`, ampliado): id `99999999999` → 404; filtros;
  `/subcategories/LAC-LEC/products`; `?upcCode=` existente e inexistente; `forgot-password` con un
  correo existente y uno inexistente (misma respuesta, un solo correo en Mailpit, consultado por su
  API en `:8025/api/v1/messages`); token usado dos veces → 400; `/docs` responde en desarrollo.
- Navegador: filtros del listado, aviso del UPC repetido al salir del campo (antes de enviar), que
  el manager no vea acciones de escritura y el flujo completo de recuperación (pedir el enlace,
  abrirlo desde Mailpit, cambiar la contraseña del manager, entrar con la nueva y después volver a
  dejar `Manager123!` para que las credenciales del README sigan sirviendo).
- Clon limpio con `docker compose up --build`: la carga sigue en 113/6/1 y la web funciona.
- Push a `main` y una sola revisión del run de GitHub Actions hasta que termine en verde.
- El borrador del correo no cambia: el enlace al repo es el mismo.
