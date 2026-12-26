# Hoja de ruta

## 1. Para salir a la luz
- [x] Supabase real, ingreso con código y con Google, y recordatorio por mail.
- [x] Actualizaciones de la base 0005 y 0006.
- [ ] Correr las [actualizaciones de la base](PUESTA_EN_MARCHA.md) 0007 y 0008 (parte C).
- [ ] Volver a pegar el script de Google y aceptar el permiso de Drive (parte H).
- [ ] Confirmar los avisos en un Android y en un iPhone reales.
- [ ] Que alguien con Garmin lo conecte (parte K): se probó con respuestas simuladas, falta con una clave real.
- [x] Completar el mail de contacto.
- [x] Copia de respaldo diaria en el Drive de MOVE.
- [ ] Ensayar una recuperación en un proyecto de Supabase vacío.
- [ ] Prueba con 10 a 20 personas durante dos semanas.

## 2. Para que vuelvan
- [x] **Ligas semanales:** grupos chicos de ritmo parecido, que se rearman cada lunes.
- [x] **Planes:** calendario compartido con zona, para hacer deporte juntos.
- [x] **Mensajes** de aliento, **desafío de la semana** y **tarjetas para compartir**.
- [ ] **Garmin en un toque**, sin computadora ni clave: pedir a Garmin el acceso Starter (gratis, hasta 1.000 personas). Si lo aprueban, hace falta una función que reciba sus avisos.
- [x] Avisos al celular de mensajes, de quien se suma a un plan y una hora antes de empezar.
- [ ] Resumen del mes.

## 3. Después del piloto
- [ ] Pasar a Cloudflare con dominio propio y repositorio privado ([parte L](PUESTA_EN_MARCHA.md)).

## 4. Para empresas y colegios
- [ ] **Modo TV:** ranking a pantalla completa que se actualiza solo.
- [ ] Administración por organización, con sus propios permisos.
- [ ] Informe agregado sin datos individuales de salud.
- [ ] Alta masiva por invitación.

## Límites conocidos
- El panel permite activar, desactivar y renombrar deportes, pero no crear: cada uno necesita sus valores MET oficiales. Se agregan en una migración.
- Avisos al celular: hasta 300 cada diez minutos con Apps Script, y pueden demorar ese tiempo en salir. En iPhone, solo con la app fijada en el inicio.
- La copia de respaldo sale en una sola consulta, y Supabase corta a los 3 segundos las que se hacen sin cuenta. Alcanza de sobra para el piloto; con miles de personas hay que partirla.
- Las frases son 24 y después se repiten.
- Hasta 100 recordatorios por día con Gmail gratuito. Con más usuarios hace falta un servicio de envío.
- Sin conexión se puede cargar, pero no ver lo de otros. Lo cargado espera en ese dispositivo: si se borran los datos del navegador antes de que vuelva la señal, se pierde.
- Se confía en lo que carga cada uno. Con premios materiales de por medio, haría falta otra validación.
