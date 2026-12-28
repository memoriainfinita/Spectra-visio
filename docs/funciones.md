# SpectraVisio — funciones

Lista de funciones confirmada por mykl el 2026-10-10 y revisada con él el 2026-11-17. Lo añadido el 2026-12-28 (presets de fábrica, cinco escenas, show, páginas de clips, fuente visual a OBS, control externo e identidad) lo encargó mykl; el detalle lo decidió Claude (`docs/diseno-abierto.md`), sin revisar por mykl. Es el contrato del rediseño: lo que no está aquí no entra sin pasar antes por revisión.

## Alcance

- Usos: reproductor con visuales, directo / VJ y fuente para OBS / streaming. Los tres están al mismo nivel (2026-11-10) y ninguno excluye a otro
- Objetivo: app profesional, universal y que merezca la pena usar
- Carencias señaladas por mykl tras probar la versión del 2026-10-10: sin control de volumen ni de reproducción; hacen falta muchas más visualizaciones
- Publicación en GitHub Pages
- Orden de implementación: el más adecuado para la app

## Principios

- Todo funciona en local: sin telemetría ni cuentas

## A. Reproducción

- Reproducir/pausar, anterior/siguiente, barra de progreso con salto, tiempo transcurrido y total
- Volumen y silencio, sin que el volumen afecte al análisis
- Lista de reproducción: varios archivos o carpeta, arrastrar y soltar, reordenar, aleatorio, repetir
- Reproducción sin silencios entre canciones (gapless), fundido cruzado opcional, normalización de volumen entre pistas
- Título, artista y carátula leídos de las etiquetas del archivo
- Teclas multimedia y controles del sistema
- Recordar lista y posición entre sesiones; copiar los archivos al almacenamiento de la app solo si el usuario lo elige

## B. Fuentes de audio

- Elección del dispositivo de entrada
- Audio del sistema o de una pestaña
- Música de Audius (artistas independientes) a la lista del reproductor
- Letras sincronizadas (LRCLIB) y carátulas (MusicBrainz) en línea para pistas que no las traen, opcional
- Directorio de radios por internet; las emisoras sin cabeceras CORS no se pueden analizar
- Ganancia de entrada y nivelado automático del análisis

## C. Análisis

- Más bandas, de subgraves a brillo, con escala de frecuencias logarítmica
- Detección de golpes por banda, BPM estimado y tap tempo manual
- Análisis estéreo, canal izquierdo y derecho por separado
- Suavizado ajustable
- Análisis previo de archivos: BPM, rejilla de golpes y cambios de sección antes de reproducir. Solo con archivos, no en directo
- Compensación de latencia entre audio y visuales: automática y ajuste manual

## D. Modulación

- Cualquier parámetro de cualquier visualización o efecto se puede conectar a una fuente de modulación: banda, golpe, oscilador lento o control MIDI
- La opacidad de una capa también se puede modular, y la cantidad de cada modulador se fija arrastrando sobre el parámetro mientras se mapea

## E. Visualizaciones

- Familias nuevas: barras de espectro (lineales, circulares, en espejo), espectrograma en cascada, variantes de onda, partículas, 3D (túnel, terreno), geometría, fractales
- Motor WebGL2 para efectos en GPU
- Milkdrop mediante Butterchurn
- Shaders importados: ISF como formato principal; pegar código al estilo Shadertoy con sus variables habituales. No se incluyen shaders de Shadertoy en la app. Sí cuatro de ejemplo escritos para ella, con la licencia del proyecto (dos Shadertoy y dos ISF), que se copian a la lista en Bibliotecas › Shaders. Esa pestaña solo gestiona los shaders (importar, pegar, ejemplos, borrar); se ponen en una capa desde el navegador de visualizaciones, como cualquier otra. La lista dice cuáles leen la fuente visual de la capa y un aviso salta si se ponen en una capa que no tiene ninguna
- Parámetros por visualización (paleta, velocidad, sensibilidad, intensidad) con panel
- Paletas de color globales
- Efectos por capa y de composición sobre cualquier visualización: brillo difuso, realimentación, espejo o caleidoscopio, paleta, corrección de color, estelas, mezcla con la fuente. Los de composición leen la fuente visual de la capa que se elija en Inspector › Composición (por defecto, la capa más alta que tenga una)
- Fuente visual: webcam, vídeo, imagen, canal de TV en directo (iptv-org) o vídeo e imagen libres de Wikimedia Commons y la NASA, para shaders y efectos; los vídeos con pausa, posición, recorte, sentido (adelante o atrás), bucle, ida y vuelta o una vez, y velocidad. Los vídeos (de archivo o en línea) y los canales de TV tienen sonido propio, apagado por defecto, con su interruptor y su volumen en Inspector › Fuente: suena mezclado con la canción y con las demás fuentes, lo oye el análisis y lo lleva la grabación; no se guarda en las escenas ni llega a OBS
- Transiciones con fundido entre visualizaciones
- Modo automático: cambio por tiempo, por golpe o al cambiar de canción. En pantalla ancha se enciende en Actuación (o con A, Mi panel, MIDI) y los ajustes están en Inspector › Composición; en móvil el interruptor está en ese panel
- Navegador de visualizaciones: miniaturas, categorías, búsqueda y favoritos
- Presets guardados, con exportación e importación, y 42 de fábrica: dos por visualización propia, uno sobrio y otro intenso
- Escenas en Bibliotecas › Escenas y presets: cinco de ejemplo y las del usuario. «Deriva», lenta y sin golpes; «Club», rítmica, para directo; «Canción», reproductor con título y letras; «Cartel», texto sobre un shader para una sala; y «Espectáculo», que enseña todo lo que hace la app: las 22 visualizaciones en tres capas por familia, ocho columnas con paleta propia que lanzan una de cada capa (osciladores, golpes, bandas con suavizado, clips que esperan al golpe y todos los efectos repartidos entre ellas), moduladores, mandos, variaciones, crossfader y Mi panel; y las que guarda el usuario con su nombre (toda la composición: capas, clips, efectos, mandos y moduladores). Cargar una reemplaza la escena y Ctrl Z la devuelve; entran en la copia de seguridad. Los presets de la capa están debajo, aparte. «Ver un ejemplo», sobre el escenario, carga «Espectáculo» mientras la escena de arranque siga sin tocar
- Show: todo el espectáculo en un `.spectra.zip` (escena, rótulos, logo, shaders que usa, MIDI, fuentes visuales y, si se quiere, sus vídeos e imágenes). Sin música, lista, atajos ni ajustes. Se abre el archivo o la carpeta, y el aviso lo deshace
- Capas superpuestas: título de la canción, letras sincronizadas (LRC), logo o imagen, texto

## F. Directo / VJ

- Aprendizaje de controles MIDI con clic derecho sobre cualquier control
- Sincronía con reloj MIDI externo (caja de ritmos, DAW)
- Atajos configurables; teclas numéricas para lanzar columnas de clips
- Cada control de la interfaz tiene un solo sitio; solo se repite en Mi panel, el buscador Ctrl K, los atajos y MIDI. Excepciones: el reproductor (barra superior y Audio) y Visualizaciones (navegador e Inspector)
- Composición por capas al estilo Resolume Arena: capas apiladas con opacidad y modo de fusión, crossfader entre lados A y B, efectos por capa y de composición, rejilla de clips
- Lanzar clips al pulsar o al siguiente golpe
- Menú de clip con clic derecho: lanzar, guardar la capa aquí, copiar, pegar, renombrar y vaciar; el nombre por defecto es el de la visualización
- Columnas de clips con nombre y lanzables con una nota MIDI, además de las teclas numéricas; las columnas se lanzan también desde la cabecera de la rejilla de Clips, no desde Actuación
- Páginas de clips: hasta 8 de 9 columnas. Teclas, MIDI y control externo actúan sobre la que se ve; cambiar de página no detiene lo que suena
- Control externo: otro programa lanza clips y columnas, mueve opacidades, crossfader y mandos, carga escenas y cambia el texto. Por OBS (obs-websocket) o por OSC y HTTP con un puente que corre en el equipo (`tools/bridge/`). Apagado de serie; no da acceso a archivos, ajustes ni grabación
- Mi panel: los controles de la app se arrastran a sus celdas desde el modo Editar
- El aviso de deshacer dice qué se deshizo cuando fue una sola cosa
- Borrar una escena guardada, un preset, un shader o la grabación conservada, y vaciar la lista, se deshace durante ocho segundos con el botón del aviso o con Ctrl Z
- Fuente visual por capa: cada capa tiene su cámara, archivo, TV o vídeo en línea. El contenido de una capa y el de un clip es Visualización o Fuente visual, y se elige y se configura en el Inspector (Contenido y Fuente, con su vista previa y los controles del vídeo). La fuente sigue en la capa cuando esta muestra una visualización, y la leen los shaders y el efecto Mezcla con la fuente. «Fuente visual» no sale como una visualización más en el navegador. La fuente se configura solo en el Inspector, también los catálogos de TV y de vídeo e imagen libres, que cargan en la capa seleccionada; Bibliotecas no tiene pestaña de fuentes. Al abrir una fuente, la capa pasa a mostrarla (salvo que ya corra un shader), y un aviso dice si el crossfader oculta el lado de esa capa
- Salida en segunda ventana para proyector, controlada desde la principal
- Apagón, congelar imagen y estrobo. Con «Reducir destellos» el estrobo se desactiva y la imagen se limita por zonas para no pasar de tres destellos por segundo (WCAG 2.3.1, no certificado)

## G. OBS / streaming

- Fuente para OBS por URL, sin interfaz, con fondo transparente o negro; la imagen la dibuja la fuente de navegador de OBS; el análisis y los controles llegan de la app abierta en el navegador, por obs-websocket. El audio no viaja por ahí: se captura en OBS aparte (por ejemplo, captura de salida de aplicación del navegador)
- La fuente visual de las capas llega a OBS en imágenes: las quietas, enteras; vídeo, cámara y TV, hasta 25 por segundo a 360p, 540p o 720p. Sin sonido. Se puede apagar
- Resolución fija y perfiles de calidad
- Grabación de la salida a vídeo con audio

## H. Universal

- App instalable (PWA) y uso sin conexión
- Móvil y táctil: escenario y reproductor siempre a la vista, cinco pestañas abajo e Inspector como hoja; gestos para cambiar de modo y controles grandes
- Interfaz en español e inglés
- Accesibilidad: todo manejable con teclado, preferencia de movimiento reducido, aviso de fotosensibilidad
- Calidad adaptativa según fps, con medidor de fps opcional
- Límite de fps y modo de bajo consumo
- Evitar que la pantalla se apague durante la visualización
- Firefox, Chrome y Edge, con alternativas donde falte soporte. Safari queda fuera del alcance (2026-11-10); el móvil es Android

## I. Proyecto

- Despliegue en GitHub Pages con GitHub Actions; ruta base relativa en Vite
- Tests de la lógica de audio y análisis

## Fuera de alcance

- WebGPU: WebGL2 cubre la lista; un segundo motor solo añade mantenimiento
- Control remoto desde el móvil: GitHub Pages es estático y emparejar dispositivos exige códigos QR en ambos sentidos o un servidor de terceros. Lo cubrirá Spectra Remote con el protocolo del control externo
- Spotify, YouTube y servicios con DRM: solo mediante captura de pestaña o de audio del sistema
- Spout, Syphon y NDI: hacia OBS, fuente de navegador o captura de ventana
- Ableton Link: necesita un puente nativo
- Lanzar clips al compás: en directo la app no sabe dónde cae el primer tiempo del compás
- Varias grabaciones guardadas en la app: el archivo se descarga al parar y la última queda para recuperarla

## Soporte de navegadores

Consultado el 2026-10-10. La columna de Safari queda como referencia: Safari está fuera del alcance desde el 2026-11-10.

| Función | Chrome / Edge | Firefox | Safari | Fuente |
|---|---|---|---|---|
| Audio del sistema o pestaña (`getDisplayMedia`) | Sí desde Chrome 74; en Linux y macOS solo audio de pestaña (Chrome 141 añade sistema en macOS) | No | No | [Addpipe](https://blog.addpipe.com/getdisplaymedia-allows-capturing-the-screen-with-system-sounds-on-chrome-on-macos.md), [MDN compat data](https://github.com/mdn/browser-compat-data/blob/main/api/MediaDevices.json), comprobado también en el Firefox de mykl |
| Web MIDI | Sí, con permiso | Sí, desde 108 | No | [Chrome](https://developer.chrome.com/blog/web-midi-permission-prompt?hl=de), [WebKit 107250](https://bugs.webkit.org/show_bug.cgi?id=107250) |
| Elegir pantalla de salida (`getScreenDetails`) | Sí, desde 100 | No | No | [web.dev](https://web.dev/articles/web-apps/multiple-screens) |

- Butterchurn: requiere WebGL2; licencia MIT; presets en el paquete `butterchurn-presets` ([npm](https://www.npmjs.com/package/butterchurn))
- ISF: el audio llega al shader como imagen, una fila por canal ([ISF primer](https://docs.isf.video/primer_chapter_8))
- Shadertoy: licencia por defecto CC BY-NC-SA 3.0 si el autor no indica otra, según fuentes secundarias ([Godot Shaders](https://godotshaders.com/?p=5533), [foro de Magic Music Visuals](https://magicmusicvisuals.com/forums/viewtopic.php?p=3522)); no comercial
