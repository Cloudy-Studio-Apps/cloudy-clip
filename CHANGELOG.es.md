# Registro de cambios

Aquí se recogen los cambios importantes de Cloudy Clip. El formato sigue
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa
[Versionado Semántico](https://semver.org/lang/es/).

Read in [English](CHANGELOG.md).

## [Sin publicar]

### Añadido

- **Animaciones de texto: pon las palabras en movimiento con un clic.** La pestaña **Animation** de un
  clip de texto tiene una sección nueva, **Text animations**. Pulsa **Add** y elige una miniatura en
  **Start**, **End** o **Loop**. Cada miniatura muestra una palabra de ejemplo con el estilo de tu
  texto, y se mueve cuando pasas el puntero por encima.
  - **Para empezar y terminar:** Typewriter (con cursor), Fade, Rise, Reveal, Slide, Pop, Drop, Spin,
    Zoom y Tracking.
  - **Todo el rato:** Wave, Pulse, Swing y Jitter.
  - Apila varias en un mismo texto. Se ven junto con **Enters**, **Stays**, **Leaves** y las claves.
  - Elige qué se mueve (**Letter**, **Word**, **Line** o **All**), qué va primero, cuánto se solapan,
    la duración, la espera y la curva. Cambiar las palabras no cambia cuánto dura.
  - Con varios clips de texto seleccionados, cambia a la vez las animaciones que comparten.
  - Dividir un clip deja la animación en su sitio. Dividir un subtítulo da dos líneas, y cada una hace
    la animación entera.
- Los agentes tienen `kinetic_list_presets`, `kinetic_add`, `kinetic_change` y `kinetic_remove`.
- Los complementos pueden añadir sus propias animaciones de texto.
- **Clips en 3D: gíralos, inclínalos y muévelos en profundidad.** La pestaña Video tiene una sección
  nueva, **3D**, con **Turn**, **Tilt** y **Depth**, para vídeos, fotos, textos, stickers, sólidos y
  composiciones. Los tres admiten claves.
  - Arrastra el nuevo **tirador de giro** bajo el clip: hacia los lados lo gira, arriba y abajo lo
    inclina, y **Shift** lo ajusta de 15° en 15°. Mover, escalar y rotar también funcionan en un clip
    girado.
  - Animaciones nuevas: **Flip**, **Swing** y **Lean** para entrar y salir, **Sway 3D** y
    **Turntable** mientras el clip está.
  - Al escribir en un texto o dibujar una máscara, la imagen se ve plana mientras lo haces.
- **Animación: haz que un clip entre, salga o no pare de moverse con un clic.** La nueva pestaña
  **Animation** del inspector tiene tres partes: **Enters**, **Stays** y **Leaves**. Cada miniatura
  muestra tu propio clip haciéndolo.
  - **Para entrar y salir:** Fade, Slide, Rise, Pop, Spring, Zoom, Drop y Spin; las máscaras Wipe,
    Circle, Clock, Split y Blocks; y los efectos Glitch, Pixelate, Ripple, Blur y Flash.
  - **Mientras está:** Pulse, Float, Sway, Turn, Shake, Blink y Glitch.
  - Cambia la dirección, la intensidad, la duración, la espera y la curva, y mezcla Fade, Size, Turn
    o Blur en cualquier entrada o salida. Arrastra la línea blanca del clip para cambiar cuánto dura,
    o el punto rojo de la imagen para cambiar de dónde viene.
  - El clip en la línea de tiempo muestra lo que hace, y recortarlo o dividirlo deja la animación en
    su sitio: un corte nunca cambia la imagen.
  - **One after another** hace que los clips seleccionados empiecen uno tras otro.
  - **Convert to keyframes** convierte un movimiento en claves que se ven igual, para editarlas a
    mano. Las máscaras y los efectos no se pueden convertir.
- Los agentes tienen `motion_list_presets`, `motion_set`, `motion_stagger` y `motion_convert`.
- Los complementos pueden añadir sus propias animaciones.
- **Degradados que se mueven:** pon claves en el relleno de un texto o de un sólido. Un degradado se
  transforma en otro, y un color se convierte en degradado y al revés.
- **Un solo relleno para textos y sólidos,** con un interruptor **Color | Gradient**. El degradado de
  un texto muestra su opacidad, igual que un color.
- Curvas **Spring** y **Steps:** dales forma arrastrando su tirador en la gráfica o con sus números.
  Las transiciones también las tienen, en **Ease**.
- **Save curve:** guarda una curva tuya con un nombre y vuelve a usarla. Haz clic derecho sobre ella
  para cambiarle el nombre o borrarla.
- **Las claves suaves siguen suaves** cuando cambias un valor en el inspector o en el lienzo.
- Los agentes tienen `keyframe_set_side`, para dar a un lado de una clave un tirador, un hold o una
  velocidad.
- Los complementos pueden añadir sus propias curvas.
- **Curvas con valores reales.** La gráfica muestra los valores en su borde izquierdo. **Alt +
  rueda** los amplía, arrastrar con el botón central los mueve, **Fit values** vuelve a mostrarlo
  todo y un indicador junto al puntero dice dónde va el arrastre. Cada fila tiene su color, y una
  chincheta deja su curva a la vista junto a otras. Los colores y las formas también tienen curva.
- **Una vista de velocidad** (**Value | Speed**): mira lo rápido que se mueve algo y arrastra un
  tirador para fijar la velocidad en una clave.
- **Tiradores en todas las curvas que los admiten.** Arrastra uno, quita uno, o actívalos y
  desactívalos con dibujos o con **H**, **Shift+H** y **Ctrl+Shift+H**. Un valor ya puede irse y
  volver entre dos claves iguales.
- **Hold a cada lado de una clave** (**Alt+H**, **Alt+Shift+H**), una esquina que se arrastra para
  decir cuándo salta el valor, y una curva nueva, **Jump**: cambia al instante y después espera.
- **Trabaja sobre la propia línea:** elígela, arrástrala, pulsa su nombre para escoger otra curva o
  añade un punto con doble clic o **+ Point**. En **Bounce** y **Elastic** esto las convierte en
  claves.
- **Alt+Arriba y Alt+Abajo** cambian el valor de las claves seleccionadas (diez pasos con Mayús), y
  Suprimir tiene un botón.
- Los agentes tienen `keyframe_to_points` y pueden decir cuándo salta un hold.
- **Ajustes → Almacenamiento:** elige dónde van la caché y los archivos de render (otro disco mantiene fluida la reproducción), mira lo que ocupa cada tipo y límpialo. Los Ajustes también se abren desde la pantalla de inicio.
- **Máscara automática:** haz clic en cualquier cosa del fotograma (una persona, un objeto) y una
  máscara la sigue. Añade clics para incluir o excluir partes, o dibuja un recuadro, y pulsa
  Seguir: SAM 2.1 sigue el objeto en tu equipo, sin subir nada, y la máscara se mantiene al
  recortar, cambiar la velocidad o invertir el clip. Los fotogramas donde la máscara puede fallar
  (perdido o dudoso) se marcan en la línea de tiempo y en la pestaña Máscara; recórrelos, haz clic
  para corregir uno y solo ese tramo se sigue de nuevo. Afinar (Consistencia, Limpieza, Borde)
  cambia la matte sin volver a seguir. La calidad es Rápida o Mejor. La máscara funciona con
  invertir, difuminado, opacidad y modos como cualquier otra, y se exporta tal como se ve en la
  vista previa. Convertir en trayectoria la vuelve una máscara de trayectoria editable con claves.
- Una sección **Máscaras automáticas** en Ajustes: dónde ejecutar (Auto, GPU o CPU), la calidad
  predeterminada, el espacio que ocupan las máscaras seguidas en disco (con Borrar) y las
  licencias del modelo.
- Los agentes tienen `automask_add`, `automask_set_prompt`, `automask_set_options`,
  `automask_track`, `automask_cancel`, `automask_status`, `automask_look` y `automask_to_path`.
- **Claves en las líneas de volumen:** las líneas de volumen de pista y Master que tienen claves
  aparecen en el panel de fotogramas clave, cuando muestra todo lo animado, donde sus puntos se editan como
  cualquier otra clave.
- **Animar un solo punto de una máscara:** clic derecho en un punto del lienzo para darle sus
  propias claves, sin mover nada.
- **Suavizado a ambos lados de una clave:** **Ease** (F9) frena al llegar a las claves
  seleccionadas y arranca suave al salir; **Ease into key** (Shift+F9) solo al llegar y **Ease out of
  key** (Ctrl+Shift+F9) solo al salir. Los tres son botones del panel de fotogramas clave.
- Los agentes tienen `keyframe_ease_keys`.
- **Anima sin salir del panel de fotogramas clave.** Aparecen todos los clips seleccionados, se muevan
  o no: **+ Add**, junto a su nombre, empieza una animación.
- **Los valores se editan en su fila:** arrastra un número hacia los lados (Mayús para pasos más
  grandes) o haz clic y escríbelo, elige un color o una opción, activa o desactiva algo. Se pone una
  clave en el cabezal.
- **Una ventana emergente para cada clave:** haz doble clic en ella, o pulsa Intro, y escribe su
  **Time** (tiempo), su **Value** (valor) y los números de su **Curve** (curva). Con varias claves
  seleccionadas las cambia juntas.
- **Más cosas con las claves:** cortar (Ctrl+X), duplicar en el cabezal (Ctrl+D) o con Alt+arrastrar,
  moverlas un fotograma con Alt+Izquierda y Alt+Derecha (diez con Mayús) y saltar entre ellas con
  Mayús+J y Mayús+K.
- **Paste keys here:** clic derecho en una fila para pegar claves en otro valor del mismo tipo, como
  la opacidad de un clip en su rotación.
- **Before the first key** (antes de la primera clave) y **After the last key** (después de la última),
  en el menú de la fila: **Hold**, **Loop**, **Ping-pong** o **Loop and add up** (repetir sumando). Las
  claves que se repiten se dibujan punteadas.
- **Los clips seleccionados se mueven juntos:** arrastra uno y los demás lo siguen, en un solo paso de
  deshacer.
- **Izquierda y Derecha mueven el cabezal un fotograma** (diez con Mayús), y la línea de tiempo lo
  mantiene a la vista.
- Las lupas junto al deslizador de zoom de la línea de tiempo ahora alejan y acercan.
- Los agentes tienen `timeline_move_clips`, `keyframe_duplicate` y `keyframe_change`, y
  `keyframe_paste` admite un `path` para pegar en otro valor.
- **Una barra para las trayectorias en la línea de tiempo.** Un clip que sigue una trayectoria tiene
  debajo una barra que muestra cuándo sale y cuándo llega. Arrastra un extremo para alargar o acortar el
  viaje, o el centro para moverlo. El viaje siempre dura toda la barra.
- **Leaves y Arrives:** un clip sale **At once** (de golpe) o **Soft** (suave), y llega con **Stop**
  (en seco), **Soft**, **Overshoot** (se pasa y vuelve) o **Bounce** (rebota).
- **Repetir un viaje:** **Loop** o **Back and forth** (ida y vuelta), con 2 a 9 vueltas dentro de la
  misma barra.
- **Un botón Path** en la barra de la línea de tiempo: empieza con una línea, un arco, un círculo, una
  onda o un bucle, dibuja tu propia trayectoria o usa una que ya tengas.
- **Trabaja la trayectoria en la imagen:** arrastra un clip por su trayectoria para decir dónde está en
  ese momento, y mueve, cambia de tamaño o gira la trayectoria entera con un recuadro. Los puntos blancos
  muestran la velocidad.
- **Varios clips en una trayectoria:** **Add clips** en la nueva sección **Path** del inspector, y haz
  clic en ellos. **Delay** marca cuánto después del anterior sale cada clip.
- Una línea amarilla muestra a qué se ajusta un clip o una barra que arrastras. Los clips también se
  ajustan a las barras.
- Los agentes tienen `path_trip`, `path_retime`, `path_mark`, `path_unmark` y `path_space`, y
  `path_create` puede empezar con una forma.

### Cambiado

- Un proyecto con una animación se guarda como versión 10, que las versiones anteriores de Cloudy
  Clip no pueden abrir.
- Un proyecto con una animación de texto se guarda como versión 11, que las versiones anteriores de
  Cloudy Clip no pueden abrir.
- Las miniaturas de **Transitions** también se mueven cuando el teclado está sobre ellas, y se quedan
  quietas si tu sistema pide reducir el movimiento.
- Los patrones al azar de las transiciones **Dissolve**, **Glitch**, **Shake** y **Light leak** se reparten
  de otra forma, así que un proyecto que las tenga muestra otros bloques, saltos y luces que antes.
- Las claves pueden bajar **Scale** de un clip hasta el 0 %. El control deslizante y el lienzo se
  siguen parando en el 1 %.
- Los proyectos anteriores se abren con los rellenos de textos y sólidos convertidos. Las claves que
  cambiaban un relleno entre color y degradado se descartan. Un proyecto con un relleno de texto o de
  sólido se guarda como versión 9, que las versiones anteriores de Cloudy Clip no pueden abrir.
- En el relleno de un texto o de un sólido, una curva que se pasa ahora se detiene en el color de la
  clave siguiente.
- Escape cancela un arrastre en la línea de tiempo y deja todo como estaba: un clip, su borde, el
  cabezal, un marcador, el borde de una transición y lo que arrastras desde la biblioteca.
- La app abre en una pantalla de inicio a ventana completa (proyecto nuevo, proyectos recientes,
  abrir un archivo) en lugar de un diálogo sobre un editor vacío, con una foca tranquila mientras
  carga. Ciérrala (o pulsa Esc) para empezar en un editor vacío.
- Añadir una clave entre otras dos conserva el movimiento: la curva se parte en dos en lugar de
  copiarse a las dos mitades. Bounce y Elastic no se pueden partir, así que ahí sí cambia.
- F9 ahora suaviza los dos lados de cada clave seleccionada. Antes solo suavizaba el camino de ella a
  la siguiente.
- Las animaciones nuevas salen suavizadas. El volumen, el paneo, las líneas de volumen y la
  velocidad empiezan uniformes. Lo que ya está animado no cambia.
- Las trayectorias ya no están en la biblioteca de medios: están en la línea de tiempo, debajo de sus
  clips.
- Arrastrar un clip que sigue una trayectoria lo mueve por ella. Mantén Mayús para moverlo a un lado,
  como hacía antes un arrastre normal.
- Un clip sigue recto más allá del final de una trayectoria abierta cuando su Progress pasa del 100 %.
  Antes se quedaba en el final.
- El interruptor **Motion path** del panel de fotogramas clave ahora se llama **Show movement**.
- La tira de curvas y el menú de claves actúan sobre el tramo entre claves, que se dibuja más grueso:
  entre claves vecinas seleccionadas, después de una seleccionada sola, o antes de la última cuando es
  la única seleccionada en su fila. **Curve after this key** del menú ahora es **Curve between
  keys**. Si la última clave también está seleccionada, una clave añadida después sigue con la curva nueva,
  y también si la última tenía la misma curva que la anterior.
- Los rombos de las claves muestran cómo llega el valor (mitad izquierda) y cómo sale (mitad
  derecha): en punta si es uniforme, curvado hacia dentro si es suave, cuadrado si se mantiene. Los
  puntos de las líneas de volumen también.
- El panel de fotogramas clave deja sitio para una pista al abrirse por primera vez, y un clic en su
  divisor no cambia nada.
- La barra de fotogramas clave tiene un orden nuevo y cabe en una ventana de 1440 px: la clave anterior
  y la siguiente rodean a **Add key**, **Cut**, **Paste** y **Duplicate** acompañan a **Copy**,
  **Smooth** solo aparece en Curves y se queda iluminado cuando está activo, y para seleccionar todas
  las claves ahora basta Ctrl+A.
- **Add key** añade en la fila de las claves seleccionadas.
- Un clic o un arrastre en la regla, y un clic en una pista vacía, caen en fotogramas enteros. La página
  Sonido sigue libre, para cortar más fino que un fotograma.
- El panel de fotogramas clave nombra cada fila por completo («Posición X») y muestra los valores como
  el inspector.
- Las máscaras de trayectoria animadas son mucho más rápidas, y la forma entera tiene sus claves en
  una sola fila «Shape».
- Arrastrar un punto de volumen hacia arriba o abajo ya no borra los puntos que tiene al lado.
- Un proyecto que usa los nuevos tipos de claves se guarda en la versión 8, que las versiones
  anteriores de Cloudy Clip no pueden abrir: una trayectoria de máscara animada, la rotación con
  claves puestas desde ahora, una clave añadida en medio de una curva fuerte o justo al lado de una
  clave de un movimiento suavizado largo, y las nuevas curvas y repeticiones que pueden poner los
  agentes.
- Para los agentes, `keyframe_set` admite también el id de un preajuste como `ease`, y la primera
  clave de un valor añadida sin `ease` (también con `keyframe_set_many`) ahora sale suavizada, salvo
  en volumen, paneo y velocidad.
- Para los agentes, las claves pertenecen a un dueño (un clip, una pista de audio, o una composición
  para su Master): `clipId` pasa a ser `ownerId` en todas las herramientas `keyframe_*`, y
  `keyframe_paste` usa `ownerIds` en lugar de `clipIds`. Los errores sobre claves son ahora
  `animation.*`.
- Para los agentes, `keyframe_set_after` es ahora `keyframe_set_loop`, que también repite antes de
  la primera clave y puede ir sumando cada repetición (`offset`). `keyframe_set_ease` admite curvas
  de muelle, escalones, libres y de valor.
- Para los agentes, `keyframe_write_span` recibe `spans`, cada uno `{ from, to, points: [{ at,
value }] }`, y devuelve los ids de las claves que escribió.
- Para los agentes, desaparecen seis herramientas `sound_*`. `sound_set_line_key` → `keyframe_set`,
  `sound_move_line_keys` → `keyframe_move` (y `keyframe_set_values` para los niveles),
  `sound_remove_line_keys` → `keyframe_remove`, y `sound_write_pass`, `sound_write_passes` y
  `sound_write_clip_pass` → `keyframe_write_span`. La ruta es `mix.volumeDb` en una pista,
  `master.volumeDb` en un Master y `sound.volumeDb` en un clip.
- Para los agentes, la nueva `mask_animate_point` pone claves a un solo punto de una máscara.

### Corregido

- Un texto con contorno y sombra también muestra su sombra en Linux.
- Escape devuelve el valor de cualquier control deslizante del inspector mientras lo arrastras.
- Arrastrar el recuadro de un clip en la vista previa mientras se reproduce ya no deja el recuadro
  atrás del puntero.
- **Esc** a mitad de un arrastre de color lo deja como estaba y no escribe nada.
- Después de arrastrar un número, **Ctrl+Z** y los demás atajos funcionan enseguida.
- Las cortinillas, Disolver, los círculos y Dividir muestran la imagen nueva entera. Con vídeos y fotos
  dibujaban solo una parte, en pantalla y al exportar.
- Dibujar una trayectoria vuelve a funcionar: la imagen no recibía el ratón.
- En un clip ralentizado, una clave nueva ya no cambia la de al lado. En uno acelerado, una clave puesta
  en el mismo fotograma que otra la actualiza.
- Una foto soltada en una pista cae en esa pista, no en la de más arriba.
- Ctrl+V pega las claves copiadas en otro clip, también después de hacer clic en él. Decía "Nothing has
  been copied".
- Las claves seleccionadas se estiran arrastrando cualquiera de los extremos de su corchete, sin
  mantener Alt.
- Los atajos como S y Espacio funcionan después de mover un deslizador.
- El deslizador de zoom de la línea de tiempo mantiene a la vista el cabezal en lugar de perder tu sitio.
- Un clip soltado donde no cabe dice por qué, y nombra por su archivo al clip que estorba.
- En Linux sin carpeta de Documentos o de Vídeos configurada, los proyectos y las exportaciones van a
  una carpeta Cloudy Clip en tu carpeta personal. Antes no se podía guardar nada y Guardar como no
  hacía nada.
- Un guardado que falla dice por qué, una sola vez.
- Es menos probable que un vídeo bueno se rechace con "The video track cannot be decoded" cuando
  entran muchos archivos a la vez.
- En Linux, el sonido de la vista previa ya no suena sucio ni se corta: el editor tomaba por
  desfase una posición que el webview da un segundo adelantada y saltaba hacia atrás sin parar.
  Además, los clips callan a tiempo en un corte, y los sonidos cortos y el último segundo de un
  archivo suenan enteros. Las exportaciones nunca se vieron afectadas.
- Un script que controla el editor aparece como un solo colaborador, no uno por ejecución, así que
  Pausar, Desconectar y deshacer se mantienen entre ejecuciones. La barra superior muestra como
  máximo cinco agentes y se desvanece si hay más; haz clic para ver la lista completa. Ya no tapa
  las pestañas de las páginas.
- Con la página Sonido abierta, pegar claves con Ctrl+V ya no las pega dos veces, como dos pasos
  de deshacer, y Supr y Ctrl+C también actúan una sola vez.
- Copiar las mismas claves de las dos mitades de un clip dividido ya no pega dos claves en el mismo
  fotograma.
- Una pasada de fader que se está grabando cuando cambias entre la mezcla A y B se descarta en lugar
  de escribirse en la otra mezcla.
- Añadir un punto a una máscara animada con claves suavizadas ya no curva la forma entre las claves,
  siempre que los puntos de alrededor se muevan al mismo ritmo, que es lo habitual. Si alguno tiene
  claves propias en otros momentos o con otra curva, la forma aún puede cambiar un poco ahí.
- Una exportación ya no salta al último nivel de una línea de volumen, ni se queda en silencio, desde
  el momento en que termina uno de los clips de la mezcla. Solo pasaba en algunos proyectos, según
  dónde terminaba el clip.
- Una línea de volumen grabada con el fader (Touch o Latch) o dibujada a mano conserva su forma: un
  nivel que se mantiene tras un movimiento ya no se escribe como una sola pendiente larga. Los
  cambios lentos de volumen también salen bien al exportar. Las líneas grabadas antes conservan la
  forma con la que se guardaron: vuelve a grabarlas si hace falta.
- Un sonido cuyo paneo se mueve conserva su lugar al exportar. Antes se volvía mono mientras cruzaba
  el centro, y uno que se quedaba a la derecha salía con los lados cambiados.
- Los fundidos de volumen muy lentos terminan en su propio nivel al exportar.
- Un cambio brusco de volumen o de paneo sigue siendo brusco en las repeticiones (al dar la vuelta un
  bucle, en el regreso de un ping-pong) y en los clips con otra velocidad. Podía convertirse en un
  fundido de hasta 0,1 s, en la vista previa y al exportar, así que esos proyectos pueden exportarse
  un poco distintos.
- Las flechas de clave anterior y siguiente ya funcionan, en el inspector y en el panel de claves.
- Una clave arrastrada o estirada se mueve en línea recta por su fila en lugar de irse en diagonal.
- Una acción que falla muestra su mensaje una vez, no dos.
- Al hacer clic en una de varias claves seleccionadas queda solo esa, así que Supr ya no las borra
  todas.
- Las líneas de volumen de las pistas y del máster se dibujan sobre sus puntos y no se salen de su
  carril.
- Una esquina seleccionada de una máscara dibujada o de una trayectoria se puede volver a arrastrar.
  Ctrl+arrastrar saca de una esquina un asa de curva.
- En la página Sonido, la barra del panel de claves ya no se mete encima del mezclador.
- Ctrl+V pega las claves copiadas después de hacer clic en la regla para elegir dónde, y en el panel
  de claves pega lo último que copiaste, sean claves o clips.
- Supr con una clave seleccionada borra solo la clave. Si había una máscara seleccionada, también se
  borraba. Mantener pulsada Supr borra una sola cosa, no una tras otra.
- Supr ya no borra una máscara, una clave o un punto de trayectoria que está oculto detrás de otra
  página o de un diálogo.
- En la página Tinte, Supr ya no borra el clip ni su sonido, y S y F9 ya no cambian clips que ahí no
  se ven.
- A los agentes que dan una curva incorrecta a `keyframe_set_ease` se les dice qué está mal.

## [0.2.0] - 2026-12-21

### Añadido

- **Más transiciones: 33 mosaicos en la pestaña Transitions (transiciones), antes eran 7.**
  **Basic** (básicas) añade **Clock wipe** (barrido de reloj), **Circle open** (círculo que se
  abre), **Circle close** (círculo que se cierra), **Split** (partir), **Split vertical** (partir en
  vertical), **Dip to white** (fundido a blanco) y **Top to bottom** (de arriba abajo); **Motion**
  (movimiento) añade **Push left**, **Push right**, **Push up** y **Push down** (empujar a la
  izquierda, a la derecha, arriba y abajo), **Slide left** (deslizar a la izquierda) y **Slide up**
  (deslizar hacia arriba); **Camera** (cámara) añade **Zoom in** (acercar), **Zoom out** (alejar),
  **Spin** (giro), **Spin left** (giro a la izquierda) y **Shake** (sacudida); **Light** (luz) añade
  **Blink** (parpadeo), **Light leak** (fuga de luz) y **Film burn** (quemadura de película);
  **Blur** (desenfoque) añade **Woosh up** (silbido hacia arriba); **Distort** (distorsión) añade
  **Pixelate** (pixelado), **Luma fade** (fundido por luminancia) y **Ripple** (onda); **Glitch**
  (fallo visual) añade **RGB split** (separación RGB). Donde aplican, usan las opciones comunes:
  suavizado, dirección, intensidad, suavidad y color. **Zoom**, **Spin**, **Shake** y **Push**
  necesitan la tarjeta gráfica para su desenfoque, y **Luma fade** y **Ripple** la necesitan del
  todo. Sin ella, la vista previa los muestra más simples, una sola vez, con un aviso, y una
  exportación se detiene con un mensaje en lugar de escribir la versión simple. Los agentes ven
  todos los mosaicos con `transition_list_presets`.
- **Seguir trayectoria:** dibuja una trayectoria sobre el fotograma, a mano alzada (un trazo que se
  suaviza en pocos puntos) o con la pluma (clic para esquinas, arrastrar para curvas), y cualquier
  número de clips la siguen. Progreso (0–100 %, con claves puestas por ti del inicio al final del
  clip) mueve el clip por la trayectoria a velocidad uniforme, así que los preajustes de curva y
  los bucles dan forma al movimiento; Posición pasa a ser un desplazamiento respecto a la
  trayectoria, para que varios clips viajen lado a lado, y Orientar según la trayectoria gira el
  clip con la curva. Cambia la forma en el lienzo (arrastra puntos y asas, doble clic para añadir
  un punto, Supr para quitarlo) y todos los clips la siguen. Dejar de seguirla o borrarla deja los
  clips donde están.
- Una sección **Trayectorias** en la Biblioteca muestra las de la composición abierta y cuántos
  clips siguen cada una, y una sección **Seguir trayectoria** en el inspector elige la de un clip o
  dibuja una nueva.
- Un clip que sigue una trayectoria muestra su nombre en la línea de tiempo; haz clic para editarla
  en el lienzo, dejar de seguirla o borrarla.
- Los agentes tienen `path_create`, `path_update`, `path_remove`, `path_attach`, `path_detach` y
  `path_list`. Los proyectos con trayectorias se guardan en la versión 5.
- **Pivote, estirar y voltear en Transformar**, como en After Effects. Cada imagen tiene un pivote
  (Pivote X/Y) sobre el que giran la escala, el estiramiento y la rotación; Posición coloca el
  pivote. Estirar ajusta Ancho y Alto por separado para aplastar y estirar, y un valor negativo
  voltea ese eje, así que un giro se puede animar suave pasando por cero. Voltear horizontal y
  Voltear vertical (en la sección Transformar y en el menú del clip) reflejan el clip y todas las
  claves de ese valor en un solo paso. Todo admite claves.
- En el lienzo, las asas laterales estiran un eje (arrastrar más allá del pivote lo voltea) y Alt+arrastrar
  la cruz mueve el pivote sin mover la imagen; las esquinas y el asa de rotación ahora trabajan
  sobre el pivote.
- Los agentes tienen `transform_flip`, y `element_set_props` acepta `scaleX`, `scaleY`, `pivotX`
  y `pivotY` dentro de `transform`.
- **Subtítulos:** marca clips de texto como subtítulos, cada uno con un estilo (Classic, Punchy,
  Intense, Whisper o uno tuyo) que fija su aspecto y posición. Si cambias un estilo, cambian todos
  los subtítulos que lo seguían; uno que cambiaste a mano conserva sus valores (se muestra con un
  rombo, con la acción Restablecer al estilo).
- Una página **Subtítulos** lista cada cue con palabras y tiempos editables, añade, divide y une
  cues, ajusta tiempos con las teclas `[`, `]` y Alt+flechas, y muestra la imagen y el sonido bajo
  la línea de tiempo. Importa y exporta `.srt` (y lee `.vtt`).
- Los agentes tienen `subtitle_add_style`, `subtitle_update_style`, `subtitle_rename_style`,
  `subtitle_remove_style`, `subtitle_reorder_styles`, `subtitle_mark`, `subtitle_unmark`,
  `subtitle_reset_to_style`, `subtitle_add_cue`, `subtitle_split_cue`, `subtitle_merge_cues`,
  `subtitle_import` y `subtitle_to_srt`.

## [0.1.0] - 2026-11-17

### Añadido

**La página Tinte (etalonaje de color)**

- Una nueva pestaña Tinte entre Editar y Sonido, con el visor, los scopes, la tira de clips y las herramientas uno junto a otro.
- Etalonajes como capas (Baby Seal) o como nodos (Leader Seal): dos vistas del mismo etalonaje, que se cambian con el interruptor de la foca. Las capas se pueden agrupar en paralelo, apiladas o por canal, con cables y uniones de llave en la vista de nodos.
- Herramientas: Básicos, ruedas (Primarias, Log, Barras y Zonas), curvas, Mezcla de color, Warper, Creativo, el mezclador RGB y límites por color y brillo con llaves compartidas.
- Espacios de color de cámara, archivos LUT (.cube), looks y fotogramas fijos.
- Copiar y pegar etalonajes, versiones, grupos de planos y un etalonaje de toda la línea de tiempo.
- Igualar un plano con otro, balance de blancos, cartas de color y tonos de piel.
- Los valores del etalonaje admiten fotogramas clave, así que un etalonaje puede cambiar a lo largo de un plano.
- Scopes, desactivar y antes/después, y herramientas del visor.
- Los etalonajes se dibujan en la GPU, igual en la vista previa, las capturas y la exportación.
- Los agentes pueden etalonar con nuevas herramientas MCP.

**Líneas de volumen y automatización (página Sonido)**

- Una línea de volumen sobre cada clip de audio, hecha con sus fotogramas clave de volumen: arrastra un punto, haz doble clic para añadir uno y pulsa Supr para borrar el seleccionado. Sigue los cambios de velocidad, las rampas y los cortes.
- Una línea de volumen por pista que no se mueve cuando los clips se mueven o se cortan. Suena en la vista previa y se escribe en la exportación, también dentro de composiciones colocadas.
- Dibujar volumen: dibuja la línea de una pista o de un clip con el lápiz. Los trazos se suavizan con un margen de 0,5 dB y solo cambian el tramo que dibujaste.
- Automatización del fader con Read, Touch y Latch en cada canal. Mover el fader mientras suena se graba en la línea como ajuste; una reproducción es un solo paso de deshacer, los bucles no se acumulan y los tramos saltados no se tocan.
- Herramientas de puntero en la barra de transporte: Seleccionar, Cortar (una cuchilla: haz clic en un clip para cortarlo ahí; con Mayús corta todas las pistas), Fundido, Dibujar volumen y Scrub.

**Grupos, formatos de audio y stems**

- Pistas de grupo (por ejemplo «Diálogo» o «Música y efectos») con su propio canal, fader, silencio y efectos. Las pistas se envían a un grupo desde el selector «Envía a», que también puede crear un grupo nuevo. Las mezclas A y B comparten los mismos grupos; solo cambian sus ajustes.
- Un grupo silenciado no suena y ya no atenúa (ducking) a otras pistas.
- Exportaciones de solo sonido en WAV, FLAC, AAC y Opus, a 44,1 o 48 kHz; WAV y FLAC en 16 o 24 bits, con dither a 16 bits.
- Stems: un archivo por grupo, más «Otros» y la «Mezcla» completa, en una sola pasada de FFmpeg. Juntos suman la mezcla antes del Master.
- El Master recibe Paneo, Silencio, Read/Touch/Latch y su propia línea de volumen en la línea de tiempo de Sonido.

**Entrega**

- Estándares de entrega: Spotify, Apple Podcasts, EBU R128 y ATSC A/85 (con sus fuentes), YouTube y TikTok (práctica habitual, sin cifra oficial) y Personalizado.
- Analizar toda la mezcla: sonoridad integrada, rango de sonoridad y pico real de exactamente lo que se exporta, y una lista de puntos problemáticos que también se marcan en la regla. Al hacer clic en un problema el cursor de reproducción salta ahí. Funciona en segundo plano, se puede cancelar y avisa cuando queda desactualizado.
- Ajustar al objetivo: un solo paso de deshacer mediante el nuevo Trim del Master (−24 a +24 dB), con un limitador si hace falta. Las exportaciones pueden ajustarse en su propia copia sin cambiar el proyecto.
- Medidores de espectro y de fase estéreo en la pestaña Sonoridad, y la línea del objetivo en «Sonoridad en el tiempo».

**Herramientas rápidas**

- Buscar tiempos: encuentra los tiempos (beats) a partir del sonido, los muestra como marcas en la línea de tiempo y sirven para el ajuste magnético. Sigue los cambios de tempo.
- Quitar silencios: elimina los tramos en silencio tras una vista previa de los cortes. En la página Sonido corta solo el sonido y deja los huecos; en la página Editar (menú del clip) corta imagen y sonido y cierra los huecos.
- Igualar nivel: lleva los clips seleccionados a la misma sonoridad, medida tal como se oye, conservando la forma de sus fotogramas clave de volumen.

**Otros**

- El compresor muestra en directo su reducción de ganancia en la pestaña Canal.
- El limitador mantiene ahora los picos reales (los picos entre muestras) por debajo de su techo, igual en la vista previa que en la exportación.
- Los agentes pueden hacer todo lo anterior con nuevas herramientas MCP, incluido cancelar sus propios análisis y leer las mediciones guardadas.

### Cambiado

- Las envolventes de volumen exportadas (fotogramas clave de clips, fundidos, líneas de pista) cambian de forma suave, muestra a muestra, en lugar de en saltos de hasta 85 ms.
- El medidor de sonoridad lee los picos reales igual que la medición de FFmpeg.
- Las herramientas de agente que esperan un trabajo largo responden en unos 25 segundos e informan del progreso; volver a pedirlo se une al mismo trabajo.
- Las herramientas de líneas de volumen reciben un `target` (una pista o `"master"`) en lugar de `trackId`.
- `project_get_state` devuelve un resumen compacto: cada composición en una línea, una composición completa (`compositionId`, o la abierta) y los medios, carpetas, sólidos, grupos de etalonaje, LUT y fotogramas fijos solo cuando se piden con `include`.
- Las herramientas de líneas y pasadas devuelven los ids de los fotogramas clave que escribieron.

### Corregido

- Los trabajos de FFmpeg ya no siguen en marcha después de cerrar la aplicación, y se borran sus archivos a medio escribir. Lo que quede de un cierre inesperado se limpia en el siguiente arranque.
- La página Sonido ya no se hace más ancha que la ventana, así que el mezclador y la vista previa pequeña siempre se ven.
- El vídeo se dibuja con el rango de brillo correcto para cada tipo de archivo. En algunos archivos los negros y blancos se estiraban dos veces, lo que aplastaba las sombras y quemaba las luces.
- Recortar o cortar un clip ajusta sus fundidos a la nueva duración, y la herramienta de recorte devuelve el clip tal como queda guardado.
- Cada salida de solo sonido tiene exactamente la duración pedida.
- Buscar tiempos mantiene el tempo completo cuando los bombos tienen huecos alternos.
- Un fotograma clave movido se detiene en el borde del clip.
- `speed_reset` tras una rampa recupera una duración original redonda.
- Arreglos en muchas herramientas MCP encontrados en una prueba completa: rechazos más claros para packs, temas, trabajos y colores desconocidos, al volver a vincular se conserva el nombre elegido, `preview_capture_frame` no mueve el cursor del agente, `junction_set` conserva las opciones dadas con un preset nuevo, y se rechaza ocultar una pista de audio.

## [0.0.1] - 2026-11-09

Las partes de esta versión que pertenecen a la página Sonido.

### Añadido

- La página Sonido: la línea de tiempo de solo audio, un mezclador con un canal por pista de audio y el Master fijo en su borde, una vista previa pequeña y las pestañas Clip, Canal, Sonoridad y Entrega.
- Volumen, paneo, silencio y solo por pista; Mezcla A/B; Mono, Atenuar y el volumen del altavoz.
- Medición de sonoridad (BS.1770) y un gráfico del historial de sonoridad.
- Efectos en pistas y en el Master: ecualizador, compresor, puerta de ruido, de-esser, limitador, ducking y reducción de ruido. La vista previa coincide con la exportación muestra a muestra. Preajustes, incluidos y propios.
- Bucle y scrub de audio en la página Sonido.
- Grabación de voz en una pista (Linux), guardada como WAV junto al proyecto. Grabar funciona sin armar una pista: crea una pista de Voz nueva.
- Marcadores en la página Sonido, en su propia fila bajo la regla.

### Corregido

- La aplicación ya no se congela cuando el reproductor de un vídeo se silencia sin estar en pantalla (un fallo de WebKitGTK).
