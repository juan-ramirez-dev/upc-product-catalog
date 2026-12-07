# Prompts utilizados

Toda la prueba se hizo en una sola sesión de Claude Code (app de escritorio). Estos son mis prompts,
en orden y tal como los escribí o dicté por voz (por eso algunos tienen errores de transcripción).
Entre corchetes, lo que hizo la IA después de cada uno.

---

### 1. Entender la prueba

> Lee mi correo, hay una prueba que se debe entregar hoy, en downloads/paquete_candidato esta el
> archivo que se descarga desde el correo adjunto.
>
> Antes Durante el desarrollo, entendamos un poquito qué es lo que quieren que hagamos. Entonces, hazme
> un summary, un resumen de todo lo que pues tiene la información del correo, la prueba como tal, qué
> es lo que quieren que haga, con qué tecnologías, como que sí, entender un poco todo eso. Y una vez que
> entendamos qué es exactamente lo que ellos quieren que yo haga, hacemos un plan de cómo desarrollarlo.
> Pero entonces primero entendamos qué es exactamente lo que ellos necesitan en la prueba

[Leyó el correo, el PDF de 11 páginas y analizó el CSV fila por fila con un script. Devolvió un
resumen, la tabla de criterios de evaluación y una primera lista de "trampas" del PDF y del CSV.]

### 2. Arquitectura y entender el negocio

> Bueno, debería ser solamente un repo con el backend y el frontend y un readme donde explique cómo
> instalar tanto backend como frontend. Y bueno, teniendo en cuenta que la arquitectura es Next y Nest,
> pues básicamente ya tenemos 1000 proyectos o un montón de proyectos donde utilizamos exactamente lo
> mismo. Entonces sería un poco seguir exactamente la misma línea. Después de todo esto es una
> aplicación simple, pero sí hay que pues garantizar seguridad. Por lo tanto, hagamos Next como
> frontend y que ese frontend llame el backend del propio Next y que ese Next backend llame al backend
> Nest. Básicamente una arquitectura en donde las cookies y todo el JWT y toda la parte de seguridad se
> queda siempre en backend y nunca entramos a guardar nada en frontend. Por el otro lado, también las
> variables de entorno solamente deberían estar guardadas en el backend, no debería haber nada guardado
> en frontend más allá de la URL del backend. [...] me parece bien la idea de que vayamos con
> encriptación de contraseñas reales [...] El 401 en el login [...] Dejémoslo como contraseña,
> credenciales incorrectas más bien. Y hagamos que todos los mensajes de error sean en español, código
> sí en inglés, carpetas, todo estructura de carpetas, todo en inglés, archivos, todo en inglés. [...]
> No deberíamos mandar todo el detalle técnico en las cosas, debería ser más mensajes que mantengan una
> buena UI y una buena UX [...] llevémoslo todo a un artifact en donde se entienda cuáles son las
> funcionalidades específicas que necesita esta aplicación [...] quiero entender el negocio, quiero
> entender qué es exactamente las funcionalidades que nos están pidiendo hacer sin escribir de más.

[Generó la página `planes/01-negocio-y-alcance.html`: qué es un UPC, el árbol de categorías,
las funcionalidades por rol, la arquitectura BFF y la simulación de la carga del CSV.]

### 3. Pedir la lista de requisitos problemáticos

> Ya entendí el listado de funcionalidades, ahora dame el listado de requerimientos tecnicos que tienen
> alguna vulnerabilidad o estan mal planteados para el desarrollo

[Devolvió los 23 puntos de `planes/02-requisitos-problematicos.md`.]

### 4. Decidir punto por punto

> [...] Hagamos sí, que toda la parte de Nest, bueno, toda la parte de secretos vivan Nest y los
> backends se intercomuniquen entre ellos. [...] las contraseñas obviamente encriptadas. Em, sí,
> hagamos ejemplo de 8 horas. Con cookie está bien [...] Login con get con usuario y contraseña. Sí,
> nada que ver. Tiene que ser post con body. [...] Credenciales incorrectas. Está bien para cualquier
> caso en el 8. [...] no agreguemos rate limit, tampoco hace falta. Puesto que si se supone que es un
> sistema interno [...] 10, eliminar con get, no, hagámoslo con un delete y a su vez pues le pones
> guards para todo el sistema de roles. [...] Los errores con el mensaje técnico completo es imposible
> [...] Hagamos un archivo de logs en donde cada error haga referencia a un mensaje técnico y, o sea,
> hagamos un archivo en donde cada error tenga un mensaje para la UI y que signifique un error técnico
> a nivel interno, pero no mostramos jamás el error completo en frontend. No, las cores obviamente
> solamente a nuestro backend. Sí, las fechas también servidor con servidor. [...] El env deja
> solamente pues las variables, pero sin valores, o con valores imaginarios. [...] hagamos char 12
> [...] La 18 podríamos dejar como que es el listado de los productos, pero que tengan como un sistema
> más bien de advertencias o como warnings. [...] Pero permitamos que se metan todos los datos, pero sí
> que haya como un lugar en donde yo vea como, hey, estos son los que no están bien. [...] Explícame
> mejor la 20. [...] No entendí el 15, [...] el 19, [...] el 22, [...] el 23.

[Explicó los puntos 15, 19, 20, 22 y 23 con ejemplos, y propuso dividir la idea de advertencias en
dos grupos: productos con advertencias y filas pendientes que no caben en las reglas fijas.]

### 5. Cerrar las decisiones

> Bueno, entonces, la 15 no, hagamos un [seed]. [...] el [seed] como tal solamente es la carga
> inicial. [...] Una vez que ya está en la base de datos, esa es la fuente de la verdad y ya. Se
> quedaría más bien como un backup [...] podemos agregar más bien un botón en donde diga como
> descargar CSV con todos mis productos. [...] El chequeo de UPC repetido, pues hagámoslo de una manera
> rápida [...] se le muestra un mensajito con una alerta bonita que diga como, hey, este código ya
> existe. Y [...] un link para ir a ver el producto [...]
>
> creo que el 22 esta bien con formatos distintos no es un error grave
>
> Hemos borrado lógico y explicamos que es mejor en caso tal de que alguien se equivoque eliminando
> alguna cosa y pues la información siga estando. Y el resultado es el mismo al final del día.
>
> la 18 es perfecta tal cual y como la describes

[Registró las decisiones en `planes/03-decisiones.md` y armó `planes/04-plan-de-desarrollo.md`,
siguiendo las convenciones de mis proyectos NestJS y Next.js existentes.]

### 6. Docker y CI/CD

> Perfecto, no elimines nada, todo está perfecto. Recuerda también hacer toda la parte de Docker
> [...] que básicamente el proyecto funcione correctamente en cualquier computador. También creo que
> sería bueno agregar un CI/CD [...] una simulación de CI/CD en donde subamos el AWS, el frontend a AWS
> CloudFront y el backend [...] y que esté como la lógica de correr las migraciones cada que se suba a
> desarrollo, cada que se suba a main, cada que se suba a producción [...] estas API keys y toda esta
> lógica va por detrás [...] con los tokens que uno tiene que guardar en GitHub Actions [...] explica en
> el README que si es que en algún punto este proyecto fuera a ser real, lo único que se tendría que
> hacer es generar el key para que las migraciones se corran solas y también para que el deploy del
> frontend se haga solo a su vez.

[Agregó Docker y CI/CD al plan y construyó el proyecto con commits incrementales.]

### 7. Continuar

> continue

[Retomó la implementación después de un cambio de modelo.]

### 8. Usuarios de prueba

> cuales son los dos usuarios?

[Respondió con los dos usuarios del seed y sus permisos.]

### 9. Publicar

> crea el repo y sube los cambios, recuerda tener cuidado con el historial de commits y dejarlo lo mas
> limpio y sencillo de entender posible

[Revisó el historial y el contenido antes de publicar. Encontró en un plan los nombres de dos
proyectos privados de mi trabajo y los cambió por una referencia genérica antes del push. Creó el
repositorio público, subió los commits y esperó a que el CI terminara en verde.]

> Sí, crea el borrador

[Dejó como borrador la respuesta al correo con el enlace, para que yo la revisara y la enviara.]

### 10. Autoevaluación

> Siendo 100% objetivo, califica la prueba usando los mismos criterios que ellos pusieron en el correo

[Calificó entre 78 y 94 según cómo se evalúe y listó los puntos débiles. Ver
`../planes/05-autoevaluacion-y-mejoras.md`.]

### 11. Mejorar

> mejoremos todos los puntos sin perder la mejora de commits

[Armó un plan. Me preguntó cómo manejar el riesgo del contrato literal del PDF y elegí mantener lo
seguro y documentar.]

> vamos a hacer recuperacion de password?

[Explicó que su plan era un comando para soporte y por qué. Me dio tres opciones y elegí la
recuperación por correo. Después implementó el plan con un commit por mejora.]

### 12. Recalificar

> sube los cambios y recalifica la prueba

[Los cambios ya estaban subidos. Recalificó entre 86 y 96 y señaló como hueco principal que no
había pruebas de punta a punta de la capa HTTP.]

> Sí, agrégalas

[Separó la configuración HTTP y la lógica de la carga para reutilizarlas, escribió 22 pruebas con
supertest contra un PostgreSQL real (en una base aparte que se recrea en cada corrida) y las agregó
al CI.]

### 13. Lo que queda con la lectura literal

> calificandolo de esta ultima manera se nos queda algo?

[Explicó que casi todo lo que falta en la lectura literal es por decisión nuestra. Encontró un
problema real: si alguien llamaba `GET /auth/login?password=…`, el filtro de errores guardaba la
URL con la contraseña en el log.]

> Sí, corrígelo

[Borró contraseñas y tokens de los logs, agregó respuestas 405 que explican la ruta segura para
las llamadas escritas como en el PDF y un aviso cuando el token llega en el body, con pruebas
unitarias y de punta a punta.]
