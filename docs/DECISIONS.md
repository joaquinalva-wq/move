# Decisiones

| # | Decisión | Por qué |
|---|---|---|
| 1 | El nombre es **MOVE**, provisorio | Pedido del dueño. Se cambia en `src/marca.ts`; el manifiesto, los íconos y las plantillas de mail se revisan aparte. |
| 2 | Proyecto de Supabase nuevo, con otra casilla | No tocar los proyectos que ya existen; el plan gratuito admite dos activos por persona. |
| 3 | Toda la lógica en funciones de Postgres | Nadie puede inventarse XP desde el navegador y no hace falta un servidor propio. |
| 4 | Modo prueba con las mismas migraciones (PGlite) | Se desarrolla y se prueba sin cuentas ni internet, con el código real y no una imitación. |
| 5 | XP como libro contable | Cada punto tiene origen. Repetir una operación no duplica; corregir agrega una línea. |
| 6 | El XP no depende del deporte ni del peso | Si dependiera, convendría elegir el deporte "que paga más" y se premiaría el cuerpo, no la constancia. |
| 7 | Topes de 90 minutos por actividad y 400 XP por día | Que no convenga exigirse de más ni inventar maratones. |
| 8 | Meta cumplida suma; no cumplida no resta | Pedido original: "no hay estrellas". Castigar aleja a quien más lo necesita. |
| 9 | La meta se fija en la primera mitad del período | Sin esto se podía poner el último día una meta ya hecha y cobrar el premio. Excepción: quien recién llega. |
| 10 | Piso de una vez por semana en las metas | Evita metas de un día al año con premio de 1.500 XP. |
| 11 | Un descanso por semana no corta la racha | Descansar es parte de entrenar. |
| 12 | El ×2 lo confirma quien creó la actividad | Un código filtrado no alcanza para cobrar. Máximo ×2 aunque sean muchos. |
| 13 | Ranking por calorías con 70 kg para todos | Con el peso real, la tabla lo delataría. |
| 14 | Las estadísticas ajenas no muestran calorías | Mismo motivo: con minutos y MET se despeja el peso. |
| 15 | Por defecto se comparte solo con los grupos propios | Privacidad razonable sin configurar nada. El ranking se elige al registrarse. |
| 16 | Riesgo siempre poblacional | Pedido del dueño y rigor: los estudios comparan grupos, no predicen a una persona. |
| 17 | Google o código por mail, sin contraseñas | Menos fricción y nada que filtrar. |
| 18 | Códigos por SMTP de Gmail; recordatorios por Apps Script | Pedido: Gmail y Apps Script. El código de ingreso lo manda Supabase, que necesita SMTP. El aviso diario es una tarea programada, justo lo que hace Apps Script. |
| 19 | El recordatorio pide solo tantas personas como mails le quedan | Gmail gratis admite 100 por día por script. Nadie queda marcado como avisado sin haber recibido el mail. |
| 20 | Cloudflare para publicar | Archivos estáticos gratis y sin límite de visitas, y se publica con cada cambio en GitHub. |
| 21 | No se pregunta la edad | Pedido del dueño. Las bases presumen autorización de un mayor. |
| 22 | Dirección visual propia, sin mostrar opciones | Pedido: "la mejor de las propuestas, no me muestres". Ver `DESIGN.md`. |
| 23 | Solo tema claro | Se usa al aire libre y la identidad se apoya en planos de color sobre papel. |
