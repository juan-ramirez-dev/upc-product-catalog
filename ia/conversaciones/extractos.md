# Extractos de las respuestas de la IA

Fragmentos relevantes de lo que respondió Claude durante la prueba, recortados y sin datos
personales. Mis prompts, en versión estructurada, están en `../prompts/README.md`.

---

## 1. Primera lectura del PDF: el aviso del Product Owner

> El aviso del PO no técnico junto con "evaluamos tu criterio" indica que el PDF incluye requisitos
> malos a propósito. [...] El más grave: el Front manda el `JWT_SECRET` en el header `X-Jwt-Secret` y
> la API firma con ese secreto. Cualquiera puede fabricar un token con rol admin.

> [Sobre el CSV] Tiene 120 filas, y el PDF exige "cargar todas las filas tal como vienen" pero también
> que el UPC sea único. Las dos reglas no se pueden cumplir a la vez.

**Qué hice con esto:** decidí corregir lo inseguro y cumplir el negocio, y documentar cada desviación.

---

## 2. Qué es un UPC y por qué no guardarlo como número

> UPC es el número de 12 dígitos que va debajo del código de barras. La caja lo escanea y lo busca en
> el catálogo; por eso no se puede repetir y es la llave real del producto. [...] No se puede guardar
> como número, aunque el PDF lo pida: la fila 102 (`010433218194`) perdería el cero y quedaría igual a
> la fila 103.

**Qué hice con esto:** acepté `CHAR(12)`.

---

## 3. Explicaciones que pedí sobre puntos que no entendí

**Punto 19, repetir la carga:**

> El PDF solo dice "no duplicar", y eso no alcanza. Día 1 se corre la carga; día 2 el admin cambia la
> descripción de "Leche Entera 1L" y elimina "Galletas de Avena"; día 3 alguien corre la carga otra vez.
> ¿La leche vuelve al texto del CSV? ¿Las galletas reaparecen?

**Punto 20, el chequeo de UPC repetido:**

> No escala: hoy son 107 productos, pero en un supermercado real son 50.000. [...] Y no garantiza
> nada: dos admins crean el mismo UPC a la vez, los dos revisan, ninguno lo ve repetido y los dos
> guardan. La garantía real es que la base no permita dos productos con el mismo UPC.

**Punto 23, borrado físico o lógico:**

> Para el usuario el resultado es el mismo: desaparece del listado. El borrado lógico además deja
> auditoría de quién borró y cuándo, permite restaurar y resuelve el punto 19: como el registro sigue
> existiendo, la carga no revive las galletas.

**Qué hice con esto:** decidí que el CSV es solo la carga inicial, que la base es la fuente de
verdad, borrado lógico, y avisar del UPC repetido con un enlace al producto existente.

---

## 4. Mi idea de "advertencias" y su límite

> Tu idea funciona, con un límite. Se puede guardar un producto con advertencias cuando el problema no
> rompe las reglas fijas de la base. [...] Las 6 filas de la parte baja no se pueden guardar como
> productos sin romper lo que acabamos de decidir: UPC único, `CHAR(12)` y subcategoría obligatoria.
> Mi propuesta es una sola pantalla de Advertencias con dos grupos: productos con advertencias y filas
> pendientes.

**Qué hice con esto:** lo acepté tal cual.

---

## 5. Errores que la IA encontró en su propio trabajo

> Las versiones 12 de `@nestjs/jwt`, `@nestjs/typeorm` y `@nestjs/config` solo vienen en ESM.
> Funcionan en Node 20.19+, pero Jest no las carga y en un Node 20 más viejo la API ni arrancaría.

> Encontré un bug real: `GET /products/99999999999` responde 500 en vez de 404, porque el id se sale
> del rango de entero de Postgres.

---

## 6. Autoevaluación

> Calificándola con los criterios del PDF, quedaría entre 78 y 94 sobre 100. El rango es amplio por una
> sola razón: no sabemos si van a revisar contra el texto literal de las historias o si van a premiar
> el criterio. [...] La defensa confirma o ajusta la nota, y ahí está el mayor riesgo: como la IA
> escribió casi todo el código, tienes que poder explicarlo sin leerlo y hacer un cambio en vivo.

**Qué hice con esto:** pedí mejorar todos los puntos sin perder la limpieza de los commits. El
detalle está en `../planes/05-autoevaluacion-y-mejoras.md`.

---

## 7. Cómo recuperar la contraseña

> Por qué propongo un comando para soporte: el PDF deja fuera del alcance la administración de
> usuarios desde el Front, y la recuperación por correo necesita un servicio de envío y más pantallas.

**Qué hice con esto:** descarté el comando y elegí la recuperación completa por correo, con Mailpit
en Docker para que el evaluador pueda probarla sin configurar nada.
