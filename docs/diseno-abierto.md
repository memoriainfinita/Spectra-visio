# SpectraVisio — diseño de lo que quedaba abierto

Encargado por mykl el 2026-12-28 («diseña los 8 si puedes y luego haz todo»). Las decisiones son de Claude, sin revisar por mykl, salvo las que citan otra fecha. Al terminar cada punto, lo que quede vigente pasa a `arquitectura.md` y `funciones.md`.

Orden: 1 → 8. El 2 va antes que el 3 porque los ejemplos usan el formato de show.

## 1. Presets de fábrica y acceso a los ejemplos

- 42 presets de capa: dos por cada una de las 21 visualizaciones propias, uno sobrio y otro intenso. Milkdrop y la fuente visual, fuera: Milkdrop ya trae 100
- Cada preset: visualización, valores, modulación y efectos. Responde al sonido y se mueve sin él (osciladores), salvo en las visualizaciones que dibujan la propia señal: barras, ondas, espectrograma y Lissajous, quietas en silencio
- Viven en el código (`src/engine/scene/factoryPresets.ts`), pasan por `normalizePreset` y no se guardan en IndexedDB ni en la copia de seguridad
- Nombres en español e inglés
- Lista: «Tus presets» y debajo «De fábrica», agrupados por visualización. Los de fábrica no se borran ni se exportan. Guardar uno modificado crea uno del usuario
- Modo automático: «Presets guardados» sigue siendo solo los del usuario
- «Escenas y presets» pasa a ser la primera pestaña de Bibliotecas y la que se abre
- Botón «Ver un ejemplo» sobre el escenario mientras la escena sea la de arranque sin tocar. Carga «Espectáculo»; desaparece al cargarlo o al cambiar la escena
- Comprobación: los 42 en captura, con pista sintética y en silencio. Se rehace el que salga casi negro, quemado o parecido a otro

## 2. Show completo y páginas de clips

### Show

- Un show es todo el espectáculo en un archivo: `<nombre>.spectra.zip`
- El plan del ecosistema (`0_draft/spectra-ecosystem/state.md`) define `.spectra` como carpeta, distribuible como `.spectra.zip`. Spectra Cue OBS usa `.spectra` para un archivo suyo. Con `.zip` no se confunden

```
mi-show.spectra.zip
  show.json              formato, versión, nombre, piezas: ["visio"]
  visio/scene.json       la escena entera, con los rótulos
  visio/shaders/         un archivo por shader que usa la escena, más index.json
  visio/midi.json        asignaciones MIDI
  visio/sources.json     fuente visual de cada capa
  visio/logo.<ext>       el logo de los rótulos
  media/                 vídeos e imágenes de las fuentes, si se incluyen
```

- Guardar: nombre y casilla «Incluir vídeos e imágenes» con su tamaño, marcada
- Abrir: un `.spectra.zip` o la carpeta descomprimida. Las carpetas de otras piezas se ignoran y no se pierden: Visio no reescribe el archivo abierto
- Abrir sustituye la escena, los rótulos, el logo, las asignaciones MIDI y las fuentes. El aviso «Deshacer» devuelve todo lo anterior, también las fuentes salvo la cámara; Ctrl Z, una vez ido el aviso, solo la escena
- Shaders: se añaden a los del usuario. Uno con el mismo código no se repite; uno con el mismo identificador y otro código entra con identificador nuevo y la escena apunta a él
- Fuentes: los archivos incluidos se abren; TV y vídeo en línea se reconectan solo si la dirección es https. La cámara no se enciende sola: el aviso dice en qué capa iba
- No entran: música y lista, atajos, ajustes, diseños, contraseña de OBS
- Archivo ajeno: rutas del zip comprobadas, límite de tamaño descomprimido, y todo pasa por los `normalize*`. Un archivo que no es un show no cambia nada
- Las escenas guardadas en la app siguen igual: cargarlas respeta los rótulos puestos
- Librería: `fflate` 0.8.4 (MIT)

### Páginas de clips

- Hasta 8 páginas de 9 columnas. Una escena guarda tantas como tenga; las antiguas cargan con una
- Las teclas 1 a 9, el MIDI de columnas y el control externo actúan sobre la página que se ve
- Cambiar de página no lanza ni detiene nada: el clip que suena sigue
- Controles en la cabecera de Clips: anterior, «2 / 3», siguiente, añadir. Quitar la página, con un botón al lado que solo está si hay más de una; Ctrl Z la devuelve
- Acciones nuevas «Página anterior» y «Página siguiente», para teclas, MIDI y Mi panel. Teclas de serie: `,` y `.`
- La página que se ve no se guarda en la escena ni es un paso de deshacer
- La versión de la escena no cambia: `columns` y `clips` miden 9 × páginas

## 3. Escenas de ejemplo

- Pasan de una a cinco. Cada una es un mundo propio, no la demostración de una función: es lo que falló en las siete anteriores (`state-history.md`, 2026-11-17)
- Se definen en `src/engine/scene/exampleScenes.ts` y pueden llevar rótulos y shaders

| Escena | Qué es | Qué usa |
|---|---|---|
| Espectáculo | La que hay | Todo |
| Deriva | Lenta, sin golpes, para ambiente o fondo | Osciladores largos, realimentación, océano y hielo |
| Club | Rítmica, para directo | Golpes, clips al golpe, estelas, neón |
| Canción | Reproductor a pantalla completa | Título y letras, una sola capa de fondo |
| Cartel | Fondo para sala o evento | Texto, shader «Flujo de ruido», dos páginas de clips |

- Con «Canción» y «Cartel» los rótulos sí se sustituyen, porque son la escena. Ctrl Z los devuelve. Al cargar otra escena se van, si no se han tocado
- Mismo criterio visual que los presets: capturas con sonido y en silencio

## 4. Fuente visual a OBS

- La fuente de navegador de OBS no tiene acceso a los archivos ni a la cámara de la app. La app le envía la imagen por la conexión que ya existe (`emit_event`)
- Imágenes: en WebP, a 1920 px de ancho como mucho. La app no puede saber cuándo aparece la fuente en OBS, así que la imagen fija y el vídeo parado se repiten cada 3 s
- Vídeo, cámara y TV: fotogramas JPEG a 25 por segundo. Calidad en Salida › OBS: 360p, 540p (de serie) o 720p
- Todo va por fotogramas, también la TV: así OBS ve el mismo tramo, sentido y velocidad que la app, sin una segunda descarga
- Solo se envían las capas que se ven y las que leen los efectos de la composición
- El análisis tiene prioridad: con datos en espera, se saltan fotogramas de vídeo, nunca de análisis
- Interruptor «Enviar la fuente visual», encendido de serie. El sonido de la fuente sigue sin ir a OBS
- Descartado WebRTC: la fuente de OBS no puede responder a la app sin darle la contraseña de obs-websocket

## 5. Control externo

- `funciones.md` lo dejaba fuera porque una página no puede recibir OSC. Se resuelve con un puente pequeño que corre en el equipo
- Un solo protocolo, en JSON por WebSocket, con dos caminos:
  - obs-websocket: `CustomEvent` de `BroadcastCustomEvent`, por la conexión a OBS que ya existe
  - Una dirección WebSocket propia, para el puente y, cuando exista, Spectra Core
- Puente en `tools/bridge/`: Node, sin dependencias. Recibe OSC por UDP y HTTP, y los pasa a la app. Spectra Cue OBS ya envía OSC y HTTP, así que puede manejar Visio sin cambiarlo
- Órdenes: las acciones de siempre (`ACTIONS`), lanzar un clip o una columna por página, opacidad de capa, crossfader, mandos, variaciones, cargar una escena por nombre y texto del rótulo

| OSC | Efecto |
|---|---|
| `/visio/action/blackout` | Cualquier acción de la app |
| `/visio/clip 2 5` | Capa 2, columna 5 |
| `/visio/column 12` | Columna 12, contando todas las páginas |
| `/visio/layer/2/opacity 0.5` | Opacidad |
| `/visio/crossfader 0.3` | Crossfader |
| `/visio/knob/3 0.8` | Mando 3 del panel |
| `/visio/scene "Club"` | Escena guardada o de ejemplo |
| `/visio/text "Descanso"` | Texto del rótulo |
| `/visio/page 2` | Página de clips que se ve |
| `/visio/blackout 1` | Apagón, encendido o apagado; igual `freeze` y `strobe` |

- Respuesta: la app envía su estado al conectar y al cambiar (columnas, opacidades, crossfader, mandos, apagón), para superficies con retorno. Vuelve solo por el puente (OSC con `--reply`, HTTP en `/visio/state`), no por OBS
- Ajustes › Control externo: dos interruptores, apagados de serie, y la dirección
- El puente escucha en `127.0.0.1`; abrirlo a la red es una opción que se escribe a mano. La conexión desde un navegador solo se acepta de los orígenes permitidos: la web publicada y `localhost`
- No da acceso a archivos, ajustes ni contraseñas, y no puede empezar una grabación
- Mando desde el móvil: no entra. Lo cubrirá Spectra Remote; el protocolo queda preparado

## 6. Identidad del ecosistema

- Origen: «Identidad visual» en `0_draft/spectra-ecosystem/state.md`
- Fondo `#0f171c`, `#1C2932` como superficie, verde de motores `#23A36C` en rellenos y `#3fc78a` en texto, Roboto en la interfaz, el prisma como marca
- Roboto variable incluida en la app (`@fontsource-variable/roboto` 6.0.1, OFL-1.1): sin pedir nada a servidores ajenos y sin conexión
- Los colores fijos de `app.css` pasan a variables de `tokens.css`
- Contraste de texto y controles, AA, medido en `src/styles/tokens.test.ts`
- Los rótulos del lienzo siguen con la fuente del sistema
- Se quedan: el nombre «SpectraVisio» (decidido por mykl el 2026-11-17), el rosa de la modulación, que distingue algo distinto, y la disposición
- Manifiesto, `theme-color` y ventanas de muelle, con la misma base

## 7. Documentación

- `arquitectura.md`: cifras y nombres comprobados contra el código; la especificación de interfaz pasa a `docs/interfaz.md`
- `funciones.md`: lo nuevo, y OSC y la fuente visual a OBS salen de donde estaban
- Guía: páginas de presets y ejemplos, shows, OBS y control externo. Capturas rehechas con `scripts/screenshots.mjs`
- README, `NOTICE.md` con las dos librerías, `state.md` y `state-history.md`
- `0_draft/spectra-ecosystem/vision.md`: la cuenta de visualizaciones y el choque de nombre de `.spectra`

## 8. Comprobación

- Pruebas unitarias en cada punto; guiones e2e de lo tocado en Firefox y Chrome, silenciados
- Guiones nuevos: presets de fábrica, ejemplos, show (guardar y abrir), páginas, fuente visual a OBS con el OBS simulado, control externo con el puente
- Al final, la batería completa
- Para mykl, en una sola ronda: música real, OBS real, móvil real, y el aspecto de presets, escenas e identidad
- Commits locales por punto. Subir a GitHub, solo cuando mykl lo diga
