# Análisis técnico y plan de puesta a nivel producción

Fecha: 2026-12-29 · Proyecto: `leer-espanol-zh` (LAN26)

## Resumen ejecutivo

El proyecto es una aplicación didáctica estática bien organizada por módulos (`nucleo`, `datos`, `vistas`), sin dependencias y compatible con `file://`. La afinación manual del campo `decir` (incluidas las grafías con **h muda** anti-deletreo y la limpieza de caracteres corruptos en `silabas.js`) es un activo importante y **se ha conservado intacto**.

Se encontraron **3 fallos críticos**, **8 fallos funcionales/pedagógicos** y **varios riesgos de mantenimiento**. Todos los fallos de código y datos de la aplicación han sido corregidos y se validan con `node tests/validar.js` (550 comprobaciones).

---

## Fallos críticos (resueltos)

| # | Archivo | Problema | Impacto | Corrección |
|---|---------|----------|---------|------------|
| C1 | `js/nucleo/instrucciones_zh.js` | `MutationObserver` observa `document.body` y, al insertar/eliminar `.le-zh-instr`, dispara su propio callback en bucle infinito. | **Congelación total del navegador** al activar «简体中文说明» y pasar a la página de sílabas (reproducido en Chromium). | Se desconecta el observador durante el renderizado, se filtran mutaciones propias y se evitan etiquetas duplicadas. |
| C2 | `js/vistas/practica.js` | `montar()` añade un `addEventListener('click')` al mismo `#libro` en cada visita a Práctica. |Listeners acumulados: tras 4 visitas, un clic en «Nueva ronda» ejecutaba la acción **4 veces** (verificado). | Listener conectado una sola vez por contenedor (`__lePracticaListener`); temporizador cancelable en cada ronda. |
| C3 | `js/vistas/practica.js` | Las entradas de `bancoPalabras()` no tienen campo `decir`; el botón «▶ Repetir» y la reproducción automática enviaban `undefined` / `data-decir=""`. | **Audio silencioso en modo Palabras** (verificado). | `bancoPalabras()` asigna `decir: p.es`. |

## Fallos funcionales y pedagógicos (resueltos)

| # | Archivo | Problema | Corrección |
|---|---------|----------|------------|
| F1 | `js/vistas/practica.js` | `bancoSilabas()` incluía pares homófonos por seseo (`sa/za`, `se/ce`, `si/ci`, `so/zo`, `su/zu`), por lo que un mismo audio tenía dos respuestas válidas. | Se deduplica por audio hablado; el examen auditivo nunca es ambiguo. |
| F2 | `js/vistas/practica.js` | `setTimeout` de 1400 ms no se cancelaba al cambiar de modo, ronda o página; podía mutar una ronda nueva o pintar en un DOM ajeno. | `cancelarTemporizador()` en `construirRonda()`, `montar()` y `refrescarAudio()`. |
| F3 | `js/vistas/practica.js` | `forzarVisual` se calculaba solo al montar; si las voces llegaban después, la práctica seguía en modo visual. | `refrescarAudio()` recalcula el modo y se invoca desde `app.js` cuando cargan las voces. |
| F4 | `js/nucleo/audio.js` | `cancel()` seguido de `speak()` en el mismo tick puede silenciar al utterance en Chrome; `.hablando` podía quedarse pegado al navegar (`render()` llama a `parar()`). | `elementoActivo` global limpiado en `parar()`/`hablar()`/`onend`/`onerror`; `speak()` diferido 30 ms; `resume()` si estaba pausado; carga de voces sin notificaciones duplicadas. |
| F5 | `js/nucleo/estado.js` | `Object.assign` superficial: un `localStorage` corrupto (p. ej. `progreso.paginas: null`) provoca `TypeError` y rompe la app. | `sanitizar()` valida tipos, acota `velocidad` (0.5–1) y `escala` (0.8–1.8), sanea mapas y puntaje. |
| F6 | `js/app.js` | `PAGINAS[].zh` contenía **español** («Portada», «Vocales»…) en vez de chino; `silabas.js` tenía `tituloZh` en español («Familia M»…). | Traducciones reales al chino simplificado (`封面`, `元音`, `M 音族`…). |
| F7 | `css/estilos.css` + `vistas.js` | El botón «Hanzi» solo ocultaba `.hanzi`; el resto del texto chino seguía visible. Además los botones de audio y el interruptor flotante aparecían al imprimir. | Se marcan los textos chinos con `lang="zh"` (semántica + accesibilidad), `.sin-hanzi [lang="zh"]` los oculta, y `@media print` oculta `.btn-sonido` y `.le-zh-instr-control`. Se añaden `:focus-visible`. |
| F8 | `js/datos/palabras.js`, `letras.js`, `silabas.js`, `index.html` | Tildes y `ñ` ausentes en palabras que cambian el acento que lee el TTS: `mama`/`papa`/`bebe`, `Buenos dias`, `Aprendo espanol`, `Si. / No.`, `Adios`, `Los numeros`, `Mi mama`… Además `<title>` repetido y «Entrada de fonetica». | Corrección ortográfica completa en los campos hablados y en la interfaz; título y metadatos corregidos. |

## Mejora del motor fonético (sin alterar tus ajustes)

`js/nucleo/pronunciacion_pro.js`:

- El mapa automático `LETRAS_AISLADAS` / `SILABAS_FONETICAS` ya **no se aplica por defecto** a frases o a `decir`: solo se usa cuando se pide explícitamente `modo: 'letra'` o `'silaba'`. Antes, `decir: 'ña.'` se reescribía a `'ñia'` (añadiendo un deslizamiento `/j/` no deseado); ahora se respeta `'ña.'`.
- Con voz española, las grafías afinadas (`dáh.`, `haih.`, `bah`, `ouh.`) llegan **textualmente** al TTS, tal como las dejaste.
- Con una voz de respaldo no española (cuando no hay voz española instalada), se elimina la `h` muda para que un motor inglés no pronuncie `/h/`: `dáh.` → `dá.`, `haih.` → `ai.`, `hola` → `ola`.
- Se acotan `rate`, `pitch` y `volume` al rango válido de `SpeechSynthesisUtterance`.

## Riesgos de mantenimiento detectados

1. **Scripts Python de parcheo**: `crear_proyecto.py`, `ajustar_pronunciacion.py`, `optimizar_pronunciacion_tts.py`, `refinar_pronunciacion_tts.py`, `aplicar_pronunciacion_pro.py`, `corregir_silabas_tts.py` y `agregar_instrucciones_zh.py` guardan **copias embebidas desactualizadas** del HTML/JS. Ejecutarlos con `--aplicar` **sobrescribiría tus correcciones de pronunciación**. **Acción realizada:** se archivaron en `D:\ChEsp_archivo_historico\scripts_python_obsoletos\`, fuera del proyecto.
2. **Respaldos `.bak` y carpetas `_backup_*`**: **Acción realizada:** se movieron a `D:\ChEsp_archivo_historico\backups\` y se añadió `.gitignore` para evitar reincorporarlos.
3. **Mezcla de finales de línea** (CRLF en `silabas.js`, `audio.js`, `index.html`, `instrucciones_zh.js`, `pronunciacion_pro.js`; LF en el resto): no afecta al funcionamiento; se puede unificar en el primer commit si se desea.
4. **Sin control de versiones**: no hay repositorio git. Para producción se recomienda `git init` en `leer-espanol-zh/` y etiquetar cada liberación.
4. **Pruebas**: se añadió `tests/validar.js` (Node, sin dependencias) que cubre sintaxis, UTF-8 sin mojibake, integridad de datos, ortografía española, motor fonético, estado corrupto y referencias HTML.

## Verificación realizada

- Reproducción y confirmación de C1 (congelación del navegador), C2 (4 llamadas por clic), C3 (`data-decir=""`).
- Recorrido de las 8 páginas en Chromium tras las correcciones: **0 errores de consola**, **237 botones de audio con texto no vacío** (antes 1 vacío), etiquetas ZH estables, listener único, «Hanzi» oculta los 20 elementos chinos.
- `node tests/validar.js`: **550/550 comprobaciones OK**.
