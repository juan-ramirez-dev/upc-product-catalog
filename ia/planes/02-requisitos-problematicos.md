# Requisitos técnicos con vulnerabilidades o mal planteados

Lista generada por la IA a partir del PDF, antes de escribir código. Mi respuesta a cada punto está en
`03-decisiones.md`.

## Crítico: cualquiera puede volverse admin

| # | Requisito del PDF | Problema |
|---|---|---|
| 1 | El Front envía el `JWT_SECRET` en `X-Jwt-Secret` y la API firma y valida con el secreto que recibe | Un atacante firma su propio token con `role: admin` usando el secreto que quiera, lo manda en el header y la API lo acepta. Anula toda la autenticación |
| 2 | El secreto va en `NEXT_PUBLIC_JWT_SECRET` | Las variables `NEXT_PUBLIC_*` terminan en el JavaScript del navegador |
| 3 | Contraseñas que soporte pueda leer desde la base | Texto plano o cifrado reversible: una filtración expone contraseñas reutilizadas en otros servicios |

## Alto: sesión y credenciales

| # | Requisito del PDF | Problema |
|---|---|---|
| 4 | Token que nunca expira | Un token robado sirve para siempre; no se puede revocar ni cambiar el rol |
| 5 | Logout = descartar el token en el Front | Logout solo visual: quien copió el token lo sigue usando |
| 6 | Token en localStorage | Cualquier XSS lo lee |
| 7 | Login por GET con usuario y contraseña en la URL | La contraseña queda en logs, historial, proxies y Referer |
| 8 | 401 que distingue usuario inexistente de contraseña incorrecta | Permite enumerar usuarios |
| 9 | (No lo pide) límite de intentos de login | Fuerza bruta. Faltante más que error |

## Medio: API y datos

| # | Requisito del PDF | Problema |
|---|---|---|
| 10 | Eliminar con `GET /products/:id/delete` | Un GET no debe cambiar datos: CSRF, prefetch, crawlers |
| 11 | Token en el body al crear, editar y eliminar | Inconsistente, termina en logs, y contradictorio: eliminar es GET y un GET no lleva body |
| 12 | Errores con el mensaje técnico completo | Expone stack traces, SQL, tablas |
| 13 | CORS abierto a cualquier origen | Cualquier sitio llama a la API desde el navegador de la víctima |
| 14 | El Front envía DateAdded, AddedBy, UpdatedDate, ModifiedBy | El cliente controla la auditoría |
| 15 | `/load` sin token | Cualquiera relanza la carga desde internet |
| 16 | Incluir `.env` en el repo | Repo público con secretos, salvo que sean valores de desarrollo |

## Mal planteados para el desarrollo

| # | Requisito del PDF | Problema |
|---|---|---|
| 17 | UPC como campo numérico | Pierde ceros a la izquierda: las filas 102 y 103 del CSV chocan |
| 18 | Cargar todas las filas tal como vienen + UPC único + subcategoría coherente | Imposible de cumplir a la vez con este CSV |
| 19 | La carga se puede repetir sin duplicar | No define si pisa ediciones o revive productos borrados |
| 20 | El Front descarga todo el listado para ver si el UPC existe | No escala y tiene condición de carrera |
| 21 | PUT o PATCH sin definir | Semántica ambigua |
| 22 | AddedBy y ModifiedBy del CSV son alias; los usuarios son correos | Dos formatos para el mismo campo |
| 23 | Borrado físico | Se pierde el rastro de quién borró y cuándo |

## Hallazgos en el CSV (120 filas)

- Fila Id 2 repetida idéntica; Id 50 usado por dos productos distintos.
- UPC `731135748917` en dos productos (Id 9 y 101).
- UPC inválidos: 11 dígitos (103), notación científica `4.24E+11` (104), letra O en vez de cero (105), espacios (107), cero a la izquierda (102), dígito verificador incorrecto (106).
- Clasificación: BEB con LAC-LEC (112), categoría vacía (113), subcategoría vacía (114), códigos en minúscula (108).
- Fechas: `2026-02-30` (115), `15/03/2026 10:00` (116), modificación anterior al alta (117).
- Fila 118 con una coma sin comillas que corre todas las columnas. Fila 111 sin descripción.
