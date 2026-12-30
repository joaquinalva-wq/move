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
| 9 | La meta se fija en la primera mitad del período (desde la 101, solo la de la semana) | Sin esto se podía poner el último día una meta ya hecha y cobrar el premio. Excepción: quien recién llega. |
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
| 20 | GitHub Pages con repositorio público durante el piloto; después, privado y Cloudflare | Pedido del dueño. No suma otra cuenta para empezar. Pages gratis exige repositorio público. |
| 21 | No se pregunta la edad | Pedido del dueño. Las bases presumen autorización de un mayor. |
| 22 | Dirección visual propia, sin mostrar opciones | Pedido: "la mejor de las propuestas, no me muestres". Ver `DESIGN.md`. |
| 23 | Solo tema claro | Se usa al aire libre y la identidad se apoya en blanco y negro con un solo color. |
| 24 | ~~El aviso diario cuenta hechos, no citas~~ | Reemplazada por la 35. |
| 25 | El aviso viaja vacío y el texto ya está en la app | Ningún dato personal pasa por Google, Apple, Mozilla o Microsoft, y alcanza con Apps Script para enviarlo. |
| 26 | Los enlaces para compartir van por la raíz (`/?i=`, `/?p=`, `/?ir=`) | En Pages las rutas profundas responden 404 y WhatsApp no mostraría la vista previa. |
| 27 | Quien llega por una invitación queda adentro al registrarse | Un paso menos: ya aceptó al tocar el enlace y ver quién invita. |
| 28 | Quien está solo compite contra su propia semana | El ranking motiva a quien va arriba; la comparación propia sirve a cualquiera. No descuenta nada si baja. |
| 29 | En los grupos se ve la actividad, sin calorías, y se aplaude | Da vida al grupo sin exponer el peso. Los aplausos no dan XP, para que nadie los canjee. |
| 30 | Una sola instalación de base (`supabase/instalar.sql`) | Cuatro archivos en orden eran cuatro oportunidades de error para quien no programa. |
| 31 | Rediseño completo: blanco, negro y naranja, con atleta 3D | Pedido del dueño: la primera estética no transmitía movimiento y la combinación de colores no gustaba. Reemplaza la figura de planos. Ver `DESIGN.md`. |
| 32 | El atleta se genera en imágenes, no en 3D en vivo | Se ve igual en cualquier celular, no gasta batería y funciona sin conexión. |
| 33 | Los identificadores de color de la base no cambian | Renombrarlos exigía tocar la base ya instalada. Solo cambia el color que se ve. |
| 34 | «Ya la fijé» lo puede decir la persona | En iPhone el navegador y la app del inicio no comparten nada, y ningún navegador lo informa siempre. Insistir a quien ya lo hizo molesta. |
| 35 | Frases textuales de deportistas argentinos, que pasan solas | Pedido del dueño. Como muchas citas circulan mal atribuidas, cada una de `src/frases.json` lleva el medio donde se publicó y el enlace. Son 24: si no se encontró la fuente, no entró. |
| 36 | (Reemplazada por la 51) Garmin automático solo para quien administra; archivo para el resto | La clave personal de Garmin es gratis y sin trámite, pero solo para los datos de su dueño. Para todos hace falta que Garmin apruebe el acceso Starter. |
| 37 | Sin Strava | Desde 2026 pide una suscripción paga para usar su conexión. |
| 38 | El archivo del reloj se lee en el dispositivo | Un archivo trae recorrido y pulsaciones. MOVE no los necesita, entonces no los recibe. |
| 39 | Los mensajes son entre quienes comparten grupo o plan | Alentar a un amigo sin abrir la puerta a desconocidos, sobre todo si hay menores. |
| 40 | La zona de un plan se escribe a mano | Alcanza para decidir si queda cerca, sin pedir la ubicación ni guardar direcciones exactas. |
| 41 | El desafío de la semana es cooperativo y vale 50 XP | Suma quien nunca ganaría un ranking. No cuenta en las competencias, para que un grupo grande no tenga ventaja. |
| 42 | La ropa nueva se gana por nivel | Da un motivo visible para subir. Es la única excepción a la regla del naranja. |
| 43 | Cada actualización de la base es un solo archivo para pegar | Mismo motivo que la 30. |
| 44 | Calorías en lugar de XP, para todo | Pedido del dueño: un número que se entiende solo. Reemplaza a la 6, 7, 10 (premio), 12 (×2), 14 y 41 (los 50 XP). |
| 45 | Las calorías del ranking, los niveles y los totales se calculan con 70 kg | Con el peso real ganaría quien pesa más, y la tabla lo delataría. Las propias, con el peso de cada uno, se ven aparte. |
| 46 | Sin ×2, premio por día ni premio por meta | Serían calorías que nadie gastó. Moverse juntos deja marca e insignias; las metas, estrellas; el desafío, una insignia. |
| 47 | La intensidad sale de un dato o de qué se hizo | "Fuerte" no significa lo mismo para dos personas. La distancia, los vatios o "jugamos un partido" se pueden comprobar. |
| 48 | Lo ya cargado se recalcula en calorías | Dos unidades en la misma tabla no se pueden comparar. No se borra ninguna actividad. |
| 49 | Puntas redondeadas en toda la app | Pedido del dueño, "más moderno". Reemplaza los bloques rectos. |
| 50 | La sesión queda guardada en el dispositivo | Un corte de señal no es motivo para volver a pedir el mail. Se cierra solo al tocar «Salir» o si el servidor la da de baja. |
| 51 | Cada persona conecta su propio Garmin, con un programa en su cuenta de Google | Pedido del dueño. Es gratis, sin esperar una aprobación de Garmin, y MOVE nunca tiene la clave. Cuesta renovar la clave al vencer. Con el acceso Starter sería un toque. La computadora dejó de hacer falta con la 121 |
| 52 | Lo del reloj suma desde la inscripción | Pedido del dueño: todos arrancan de cero. Lo cargado a mano sigue con siete días de margen. |
| 53 | Con Garmin, la intensidad sale de las pulsaciones | Es la medida más objetiva que hay. El cálculo se hace en la cuenta de la persona: a MOVE llega solo suave, media o fuerte. |
| 54 | Sin conexión se carga igual y se suma después | En una cancha o en la montaña no hay señal, y quien no puede cargar en el momento se olvida. Cada pedido lleva una clave propia: aunque llegue dos veces, suma una. |
| 55 | El inicio muestra una sola sugerencia por vez | Antes competían ocho bloques. Ahora va lo de hoy, la semana, el próximo plan y un paso a la vez; el resto está en su pantalla. |
| 56 | El consejo sale de lo que cada uno hizo o va a hacer | Qué comer importa antes o después de moverse, no en abstracto. Si no hay nada cargado ni planeado, va uno general distinto por día, siempre con la fuente a la vista. |
| 57 | Avisos de mensajes y planes, con tope de tres por día y silencio de 22 a 8 | Sin aviso, un mensaje de aliento se lee dos días tarde. Con demasiados, la gente los apaga todos. El de una hora antes sale siempre: es una cita con otros. La señal viaja vacía y el celular le pregunta a MOVE qué mostrar: ningún nombre pasa por Google ni Apple. |
| 58 | Copia de respaldo diaria en el Drive de la casilla, sin los mensajes | El plan gratuito de Supabase no trae copias y perder el historial mata la constancia. Los mensajes quedan afuera: son privados y no hacen falta para volver a empezar. |
| 59 | El plan de 4 semanas parte de lo que cada uno viene haciendo | Un plan igual para todos aburre a unos y corre a otros. Va hacia los 150 minutos de la OMS; quien ya está ahí suma una hora, y de 300 en adelante se sostiene. No llegar no quita nada |
| 60 | Récords contra uno mismo, por deporte | Superar a otro depende del otro; superarse, no. Hace falta haber hecho ese deporte dos veces antes, porque la primera vez todo sería récord. Ritmo y potencia piden 20 minutos |
| 61 | En el grupo se destaca por días y por mejora, no por calorías | Para eso ya está el ranking. Así puede aparecer quien camina todos los días o quien duplicó lo suyo |
| 62 | Quien carga desde un plan queda unido con los demás sin confirmar | Ya habían dicho que iban. El código sigue para lo que no se planeó |
| 63 | Tu mes, contado de a una idea por pantalla | Se mira en medio minuto y se comparte. Suma cuánto falta para cada insignia |
| 64 | Cada deporte con su gesto y una tercera contextura | Un remate de vóley dibujado como tenis le quita sentido a la figura. Que más personas se reconozcan vale el peso de las imágenes |
| 65 | El panel de empresas y colegios da solo totales, desde 5 personas | Quien organiza necesita saber si funciona, no quién se movió. Con menos de 5 se podría deducir |
| 66 | La pantalla grande muestra solo a quien aceptó el ranking general | La ve cualquiera que pase por ahí, no solo el grupo |
| 67 | Todo lo anterior en un solo archivo de base, la 0009 | Se pega una vez y no seis |
| 68 | Al crear un grupo se elige: competencia, equipo o equipos que compiten | Pedido del dueño: "no debe ser siempre 100% competencia el enfoque". Se puede cambiar después; las actividades no se tocan. Los grupos que ya existían siguen en competencia |
| 69 | El modo equipo no tiene puestos | Muestra el total, el promedio y a la gente en orden alfabético, con un botón para alentar. Un ranking al lado lo volvería a hacer competencia |
| 70 | Los equipos de un grupo se comparan por promedio por persona | Con la suma gana el que tiene más gente |
| 71 | El ranking público tiene al lado la comunidad: total y promedio de todos | Pedido del dueño: que se perciba "por un lado como una competencia que te impulsa, y por otro lado como una comunidad" |
| 72 | Salir primero no da nada | Pedido del dueño. Estrellas e insignias son por cumplir objetivos, y una prueba lo controla |
| 73 | Se cita también que competir dio más pasos que colaborar (STEP UP) | Es lo que encontró el estudio. Se muestran los tres números y no solo el que conviene |
| 74 | El atleta se arma con lo que cada uno desbloquea: ropa, peinados, tintes, accesorios, fondos y gestos | Pedido del dueño: "debe haber mucho eso de gamificación". Son 79 cosas y 26 vienen desde el principio, para que nadie arranque con las manos vacías |
| 75 | Se desbloquea por seis caminos y no solo por calorías | Nivel, metas cumplidas, días, deportes distintos, días con alguien y probar un deporte. Así el que camina todos los días también avanza |
| 76 | Piel, contextura y peinados comunes no se ganan | Verse representado no es un premio |
| 77 | El dibujo mejora con el nivel: volumen, sombra, luz, músculos, estela | Pedido del dueño: "que el avatar vaya mejorando y sea cada vez más real". Mejora el dibujo, no el cuerpo: la contextura elegida no cambia nunca |
| 78 | Lo desbloqueado se avisa al terminar de cargar, al entrar y en el celular | Pedido del dueño. Si se deshace la carga antes de verlo, no se ganó; lo ya anunciado no se quita |
| 79 | Alias y atleta de todos quedan a la vista, en Gente | Pedido del dueño: "que todos podamos ver el nombre y el avatar de todos". Solo con cuenta, sin números, y cada uno puede apagarlo |
| 80 | El aviso del día, a cualquier hora en punto de 6 a 22 | Pedido del dueño. Reemplaza los tres horarios fijos |
| 81 | Un aviso cuando alguien cercano propone un plan | Un plan que nadie ve no junta a nadie. Uno por día como máximo y solo si es de un grupo propio o de un deporte que ya hizo |
| 82 | Entrenar va aparte: no carga actividades ni suma | Pedido del dueño: "que no se mezcle con todo lo demás". En el celular se llega desde el Inicio y desde Yo; en la computadora está en la barra lateral |
| 83 | Los pesos anotados quedan en el dispositivo | Es una libreta. Mandarlos a la base pediría más datos personales sin que hagan falta |
| 84 | Para subir de peso, una sola regla: hacer dos repeticiones más que las 12 buscadas | Está dentro del 2 a 10 % que recomienda el ACSM y se entiende sin planilla |
| 85 | El plan de maratón pide poder correr antes 16 km cómodo | Prometer una maratón desde el sillón lastima. Para eso está el de 0 a 5 km |
| 86 | Gratis para todos, dicho en la portada y en el pie, y un buzón de ideas | Pedido del dueño. Las ideas van por mail a la casilla de MOVE desde el correo de cada uno |
| 87 | Violeta y negro, con blanco y celeste, en lugar de naranja y negro | Pedido del dueño: "colorido pero no en exceso, claro, atrapante". El violeta manda y el celeste acompaña; con más colores fuertes ninguno llama la atención. Reemplaza el color de la 31 y la 42. La ropa naranja sigue existiendo, para ganar |
| 88 | Lo que no hace falta a primera vista va en desplegables con título y un dato | Pedido del dueño. No se quitó nada; el dato permite decidir si abrirlo |
| 89 | El grupo nuevo se manda por WhatsApp apenas se crea, con un enlace que suma solo | Pedido del dueño. El grupo de WhatsApp lo elige la persona: WhatsApp no deja que lo haga una web |
| 90 | Recomendar MOVE se premia en dos partes: contarlo y que alguien entre | WhatsApp no informa si el mensaje se envió. Con una sola parte, alcanzaría con tocar el botón muchas veces |
| 91 | Recomendar da estrellas, insignias y ropa, nunca calorías | El ranking es de lo que se movió cada uno, y tiene que seguir siéndolo |
| 92 | Los pasos se anotan a mano o se estiman, y no suman calorías | Una web no puede leer el contador del celular. La caminata ya suma al cargarla: contar también los pasos sería contarla dos veces |
| 93 | Los pasos los ve solo cada uno | No hacen falta para competir y son un dato más de la vida de alguien |
| 94 | El muro de alimentación se ordena por me gusta, con la opción de ver lo más nuevo | Pedido del dueño. Sin esa opción, lo recién publicado no lo vería nadie |
| 95 | El muro va sin fotos y se oculta solo con tres avisos | Guardar y revisar fotos pide otro servicio y a alguien mirando todos los días. Tres personas distintas alcanzan para frenar algo hasta que se revise |
| 96 | Cada grupo tiene su muro con lo que carga su gente, con me gusta y comentarios, y es lo primero que se ve | Pedido del dueño: "para motivarse o festejarse". Lo lee y lo escribe solo quien está en el grupo; en la parte pública no hay comentarios |
| 97 | Cualquiera puede alentar a cualquiera, pero con frases ya escritas y una por día | Pedido del dueño. Entre desconocidos, el texto libre abre la puerta a molestar. Para escribirse hay que compartir un grupo o un plan, y se apaga en Ajustes |
| 98 | El Inicio muestra un solo número grande, y se elige: hoy, semana, mes o año | Pedido del dueño: no se entendía qué era de hoy y qué de la semana. El número siempre dice de qué días es |
| 99 | Quien escribe un Gmail ve primero la entrada con Google | Es la misma cuenta y no depende de que llegue ningún mail |
| 100 | 14 deportes más y un buscador que entiende otras palabras | Pedido del dueño. El tenis ya estaba y no se encontraba: el problema era la lista larga |
| 101 | La meta del mes y la del año arrancan el día en que cada uno se la pone | Pedido del dueño: "cada uno ve y cumple sus objetivos en diferente fecha". El ranking y las estadísticas siguen por calendario, porque ahí se comparan los mismos días |
| 102 | La semana sigue de lunes a domingo | El ranking, las ligas y la recomendación de la OMS se miran por semana. Con otra semana para la meta habría dos "esta semana" distintas en la misma pantalla |
| 103 | Con la meta cumplida, la siguiente arranca cuando esa termina | Si no, se podrían poner varias metas de un mes en los mismos días y juntar estrellas de más |
| 104 | Hábitos y pomodoros, sin calorías ni ranking | Pedido del dueño: "no deben incidir en la cantidad de calorías". Son privados porque dicen mucho de cada uno |
| 105 | La meta son 21 días y la app aclara que no es una ley | Pedido del dueño. Los 21 salen de un libro de 1960; el estudio de Lally encontró 66 en la mitad de los casos. Por eso hay una segunda insignia a los 66 |
| 106 | Se cuentan días hechos, no seguidos | Saltear una vez no frenó el hábito en el estudio, y volver a cero invita a abandonar |
| 107 | Los hábitos ganan fondos propios | Pedido del dueño: algo distinto de lo que dan las calorías |
| 108 | El reloj sale de Ajustes y va al menú | Pedido del dueño: se lo preguntaron varias veces |
| 109 | Accesos directos en el inicio y marcador más bajo en el celular | Pedido del dueño: la gente casi no desplaza. Los accesos asoman en la primera pantalla, con Hábitos primero |
| 110 | Ningún botón gris sin explicación: se puede tocar y dice qué falta. Al crear un grupo, "competencia" ya viene elegido | El dueño creyó que crear grupos estaba bloqueado: faltaba elegir el modo y nada lo decía |
| 111 | Quien entra a un grupo se ve enseguida, aunque no haya cargado nada. Los integrantes los ven todos, no solo quien lo creó | La lista salía del ranking, que oculta los ceros: agregar a alguien parecía no haber andado |
| 112 | Cuando alguien entra a un grupo, quienes están a cargo lo ven en el inicio y en el grupo, con un botón para darle la bienvenida que manda un mensaje | Pedido del dueño: entrar a un grupo y que nadie lo note enfría a cualquiera |
| 113 | Hasta 5 personas a cargo de un grupo. Quien lo creó sigue siendo el único que lo borra o cambia quién está a cargo | Pedido del dueño: un colegio o una empresa no dependen de una sola persona |
| 114 | Un plan se puede repetir todas las semanas. Se crean las próximas cuatro fechas y se renuevan solas; cada uno elige «voy siempre» o solo esa vez | Pedido del dueño: el pádel de los jueves se cargaba de nuevo cada semana |
| 115 | Desafío entre dos grupos: una semana, por promedio de calorías por persona, y hay que aceptarlo. Sin premio por ganar | Pedido del dueño. El promedio hace que el tamaño no dé ventaja. Un grupo privado solo se desafía con enlace, para no mostrarlo a gente de afuera |
| 116 | Un hábito se puede hacer de a dos. Cada uno conserva el suyo y ve los días del otro; cortar no borra nada | Pedido del dueño: con alguien cuesta menos. El resto de los hábitos siguen siendo privados |
| 117 | Siete prendas (remera, musculosa, entrenamiento, manga larga, equipo, buzo y campera), tres barbas, laurel y corona | Pedido del dueño: había una sola remera y le quedaba femenina a todos. Cuatro prendas y las barbas vienen de entrada, para que cualquiera se reconozca desde el primer día |
| 118 | El nivel se ve en el atleta: una base de siete tramos que se encienden, estela, chispas y luz dorada, y un aro en el avatar | Pedido del dueño: que se note el progreso. Cambia lo que lo rodea, nunca el cuerpo |
| 119 | El código pedido se recuerda una hora en el dispositivo: al volver del mail, la pantalla sigue donde estaba. Entra solo al completar los seis números, se puede pegar la frase entera, y los tropiezos del correo se reintentan una vez | A varias personas les salió un error al entrar. En muchos celulares la app se cierra al ir al mail: al volver pedían otro código y el servidor lo rechazaba por apurado |
| 120 | Lo que falla al entrar queda escrito en la pantalla, con el motivo real y un detalle técnico corto | Un cartel que se va solo no deja saber qué pasó, y decir «código incorrecto» cuando no hay internet confunde |
| 121 | Garmin se conecta desde el celular en dos pasos: crear la clave y pegarla en una página de Google que publica el dueño una sola vez. La página corre con la cuenta de quien la abre y guarda la clave ahí. Copiar el programa en una computadora queda como alternativa | Pedido del dueño: exigir una computadora dejaba a casi todos afuera. Así sigue siendo gratis y la clave sigue sin llegar a MOVE. Google muestra un aviso de aplicación no verificada, y sin verificar admite unas 100 personas |
| 122 | El atleta se rehízo con más definición: cara, manos, pelo, tela y zapatillas nuevas, imágenes más grandes y con menos compresión, y dibujo a la nitidez real de cada pantalla | Pedido del dueño: la mejor calidad posible. Pesa más por persona, pero cada una baja solo las capas de su atleta y quedan guardadas en el celular |
