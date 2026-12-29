# Mi primer libro de español · LAN26

Aplicación web **estática** (sin servidor ni dependencias) para aprender lectura y pronunciación española con apoyo fonético en chino simplificado.

## Uso

1. Abrir `index.html` en Chrome o Edge (funciona incluso con `file://`).
2. Instalar una voz en español en el sistema si el aviso `No hay voz en español instalada` aparece:
   **Windows > Configuración > Hora e idioma > Voz > Agregar voz (Español)**.
3. Sin voz española, la práctica funciona automáticamente en modo visual.

## Validación

```bash
node tests/validar.js
```

Comprueba codificación UTF-8, sintaxis de todos los JS, integridad de los datos didácticos, ortografía española que afecta al acento del TTS, motor fonético, resiliencia de `localStorage` y referencias del HTML.

## Arquitectura

```
index.html
css/estilos.css
js/
  nucleo/
    util.js               escape HTML y utilidades de azar
    estado.js             configuración y progreso en localStorage (validado)
    pronunciacion_pro.js  normalización fonética antes de hablar
    audio.js              envoltorio de speechSynthesis con gestión de voces
    instrucciones_zh.js   etiquetas opcionales en chino simplificado
  datos/
    letras.js             vocales y consonantes (campo "decir")
    silabas.js            20 familias silábicas (campo "decir")
    palabras.js           7 categorías, 15 frases, 2 lecturas
  vistas/
    vistas.js             HTML de las 7 páginas de contenido
    practica.js           juego auditivo/visual de 8 preguntas
  app.js                  navegación, barra de herramientas y eventos
tests/validar.js          suite de comprobaciones automáticas
```

### Diseño de la pronunciación (`decir`)

El campo `decir` de `letras.js` y `silabas.js` es **la fuente autoritativa del audio**. Se afinó manualmente para que los sintetizadores no deletreen sílabas sueltas («b-a») ni completen palabras largas («niña», «lluvia»). Incluye grafías con **h muda** (`dáh.`, `bah`, `haih.`, `ouh.`): en español la `h` nunca suena, pero obliga al TTS a tratar la cadena como una sílaba y no como letras aisladas.

- Con voz española: `pronunciacion_pro.js` conserva `decir` **tal cual**.
- Sin voz española asignada (voz de respaldo del sistema, p. ej. inglesa): se elimina la `h` muda para evitar que se pronuncie con aspiración `/h/` (`dáh.` → `dá.`, `haih.` → `ai.`, `hola` → `ola`).

Los scripts Python de parcheo originales se archivaron en `D:\ChEsp_archivo_historico\scripts_python_obsoletos\` (fuera del proyecto). **No ejecutarlos**: contienen copias antiguas embebidas del HTML/JS y sobrescribirían las correcciones de pronunciación actuales. La única fuente de verdad es esta carpeta.

## Publicar en GitHub

Esta carpeta (`leer-espanol-zh`) es la raíz del repositorio: subir su contenido (o ejecutar `git init` dentro de ella). No incluye respaldos ni archivos temporales; `.gitignore` evita volver a incorporarlos.
