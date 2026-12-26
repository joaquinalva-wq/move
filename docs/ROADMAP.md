# Hoja de ruta

## 1. Para salir a la luz
- [x] Supabase real, ingreso con código y con Google, y recordatorio por mail.
- [x] Actualizaciones de la base 0005 y 0006.
- [ ] Correr la [actualización de la base](PUESTA_EN_MARCHA.md) 0007 (parte C).
- [ ] Volver a pegar el script de los mails, que ahora hablan de calorías (parte H).
- [ ] Confirmar el aviso diario en un Android y en un iPhone reales.
- [ ] Que alguien con Garmin lo conecte (parte K): se probó con respuestas simuladas, falta con una clave real.
- [x] Completar el mail de contacto.
- [ ] Copia de seguridad periódica (el plan gratuito no la trae).
- [ ] Prueba con 10 a 20 personas durante dos semanas.

## 2. Para que vuelvan
- [x] **Ligas semanales:** grupos chicos de ritmo parecido, que se rearman cada lunes.
- [x] **Planes:** calendario compartido con zona, para hacer deporte juntos.
- [x] **Mensajes** de aliento, **desafío de la semana** y **tarjetas para compartir**.
- [ ] **Garmin en un toque**, sin computadora ni clave: pedir a Garmin el acceso Starter (gratis, hasta 1.000 personas). Si lo aprueban, hace falta una función que reciba sus avisos.
- [ ] Avisar al celular cuando llega un mensaje o alguien se suma a un plan. Hoy se ve al abrir la app.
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
- Avisos al celular: hasta 300 por hora con Apps Script. En iPhone, solo con la app fijada en el inicio.
- Las frases son 24 y después se repiten.
- Hasta 100 recordatorios por día con Gmail gratuito. Con más usuarios hace falta un servicio de envío.
- Sin conexión se puede cargar, pero no ver lo de otros. Lo cargado espera en ese dispositivo: si se borran los datos del navegador antes de que vuelva la señal, se pierde.
- Se confía en lo que carga cada uno. Con premios materiales de por medio, haría falta otra validación.
