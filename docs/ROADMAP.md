# Hoja de ruta

## 1. Para salir a la luz
- [x] Supabase real, ingreso con código y con Google, y recordatorio por mail.
- [x] Actualizaciones de la base 0005 a 0009.
- [x] Actualizaciones de la base 0010 (modos de grupo y comunidad) y 0011 (desbloqueos, horario del aviso y gente): instaladas por el dueño el 26 de diciembre de 2026.
- [x] Actualización de la base 0012 (pasos, recomendar y muro de alimentación) y 0013 (muro de grupo, aliento, deportes y calorías por mes y año): instaladas por el dueño el 27 de diciembre de 2026.
- [x] Actualización de la base 0014 (metas del mes y del año con fecha propia): instalada por el dueño el 27 de diciembre de 2026.
- [x] Actualización de la base 0015 (hábitos y pomodoros): instalada, comprobado el 28 de diciembre de 2026.
- [x] Actualización de la base 0016 (personas a cargo, bienvenida, planes que se repiten, desafío entre grupos, hábitos de a dos y ropa nueva del atleta): instalada, comprobado el 29 de diciembre de 2026.
- [x] El código por mail le llega a alguien que nunca entró, aunque Gmail lo manda a Spam. La pantalla lo avisa ([qué revisar](PUESTA_EN_MARCHA.md#si-a-alguien-no-le-llega-el-código)).
- [ ] Que no caiga en Spam: mandar los mails desde un dominio propio.
- [x] Script de Google vuelto a pegar, con el permiso de Drive (parte H): el dueño lo confirmó el 26 de diciembre de 2026.
- [ ] Confirmar los avisos en un Android y en un iPhone reales.
- [x] Publicar el conector de Garmin y poner su dirección en `src/marca.ts` (29 de diciembre de 2026): se conecta desde el celular en dos pasos.
- [ ] Que alguien con Garmin lo conecte (parte K): se probó con respuestas simuladas, falta con una clave real.
- [x] Completar el mail de contacto.
- [x] Copia de respaldo diaria en el Drive de MOVE.
- [ ] Ensayar una recuperación en un proyecto de Supabase vacío.
- [ ] Prueba con 10 a 20 personas durante dos semanas.

## 2. Para que vuelvan
- [x] **Ligas semanales:** grupos chicos de ritmo parecido, que se rearman cada lunes.
- [x] **Planes:** calendario compartido con zona, para hacer deporte juntos.
- [x] **Mensajes** de aliento, **desafío de la semana** y **tarjetas para compartir**.
- [ ] **Garmin en un toque**, sin clave: pedir a Garmin el acceso Starter (gratis, hasta 1.000 personas). Si lo aprueban, hace falta una función que reciba sus avisos.
- [x] Avisos al celular de mensajes, de quien se suma a un plan y una hora antes de empezar.
- [x] **Tu plan de 4 semanas**, **récords propios**, destacados del grupo y **resumen del mes**.
- [x] **Desbloqueos** para el atleta, con aviso, y un dibujo que mejora con cada nivel.
- [x] **Gente:** alias y atleta de todos.
- [x] **Entrenar:** ejercicios animados, rutinas y planes para correr.
- [x] **Pasos**, **recomendar MOVE** por WhatsApp y **muro de alimentación**.
- [x] Violeta y negro, gráficos nuevos y desplegables.
- [x] **Hábitos y pomodoros** con recordatorio, y el reloj en el menú.
- [x] **Hábitos de a dos**, **planes que se repiten** y **desafío entre dos grupos**.
- [x] **Bienvenida** a quien se suma a un grupo.
- [x] **Atleta** con siete prendas, barbas y el nivel a la vista.
- [ ] Invitar desde MOVE a alguien que ya tiene cuenta. Hoy se invita por WhatsApp, enlace o QR.
- [x] **Muro de cada grupo** con me gusta y comentarios, y **alentar** a cualquiera.
- [ ] Avisar al autor cuando comentan lo que publicó en el muro de alimentación. En el de los grupos ya avisa.
- [x] Planes con filtros, al calendario del celular y para cargar con un toque lo que ya hiciste.

## 3. Después del piloto
- [ ] Pasar a Cloudflare con dominio propio y repositorio privado ([parte L](PUESTA_EN_MARCHA.md)).

## 4. Para empresas y colegios
- [x] **Pantalla grande:** ranking, desafío y QR, que se actualizan solos.
- [x] **Panel e informe imprimible** con totales, sin datos de nadie en particular.
- [x] Alta de mucha gente con un enlace, un QR, un mensaje listo y un afiche.
- [ ] Probar la pantalla grande en una tele y el informe en una impresora reales.
- [x] Varias personas a cargo de un mismo grupo, hasta 5.

## Límites conocidos
- El panel permite activar, desactivar y renombrar deportes, pero no crear: cada uno necesita sus valores MET oficiales. Se agregan en una migración.
- Avisos al celular: hasta 300 cada diez minutos con Apps Script, y pueden demorar ese tiempo en salir. En iPhone, solo con la app fijada en el inicio.
- La copia de respaldo sale en una sola consulta, y Supabase corta a los 3 segundos las que se hacen sin cuenta. Alcanza de sobra para el piloto; con miles de personas hay que partirla.
- Los pasos no se leen solos: ni iPhone ni Android se los dan a una web. Hace falta una aplicación de las tiendas.
- WhatsApp no informa si un mensaje se envió, ni deja que MOVE elija el grupo: lo elige la persona.
- El muro no admite fotos: guardarlas y moderarlas pide otro servicio.
- Las frases son 24 y después se repiten.
- Hasta 100 recordatorios por día con Gmail gratuito. Con más usuarios hace falta un servicio de envío.
- Sin conexión se puede cargar, pero no ver lo de otros. Lo cargado espera en ese dispositivo: si se borran los datos del navegador antes de que vuelva la señal, se pierde.
- Se confía en lo que carga cada uno. Con premios materiales de por medio, haría falta otra validación.
