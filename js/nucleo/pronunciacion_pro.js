/* ============================================================
   MOTOR FONETICO PRO PARA TTS (ESPANOL Y CHINO MANDARIN)
   ============================================================ */
(function (global) {
  "use strict";

  // Mapa fonetico para evitar deletreo ("b-a") y expansion a palabras
  // largas ("niña", "lluvia") en sintetizadores de voz en espanol.
  // Solo se aplica cuando el llamador indica modo "letra" o "silaba".
  const SILABAS_FONETICAS = {
    "ba": "ba",
    "be": "be",
    "bi": "bi",
    "bo": "bo",
    "bu": "bu",
    "bá": "ba",
    "bé": "be",
    "bí": "bi",
    "bó": "bo",
    "bú": "bu",
    "ña": "ñia",
    "ñe": "ñie",
    "ñi": "ñii",
    "ño": "ñio",
    "ñu": "ñiu",
    "lla": "ya",
    "lle": "ye",
    "lli": "yi",
    "llo": "yo",
    "llu": "yu",
    "lla / ya": "ya",
    "lle / ye": "ye",
    "lli / yi": "yi",
    "llo / yo": "yo",
    "llu / yu": "yu",
    "ya": "ya",
    "ye": "ye",
    "yi": "yi",
    "yo": "yo",
    "yu": "yu",
    "cha": "cha",
    "che": "che",
    "chi": "chi",
    "cho": "cho",
    "chu": "chu",
    "que": "ke",
    "qui": "ki",
    "gue": "gue",
    "gui": "gui",
    "güe": "güe",
    "güi": "güi",
    "ce": "se",
    "ci": "si"
  };

  const LETRAS_AISLADAS = {
    "a": "a",
    "e": "e",
    "i": "i",
    "o": "o",
    "u": "u",
    "b": "be",
    "c": "ce",
    "d": "de",
    "f": "efe",
    "g": "ge",
    "h": "ache",
    "j": "jota",
    "k": "ka",
    "l": "ele",
    "m": "eme",
    "n": "ene",
    "ñ": "eñe",
    "p": "pe",
    "q": "cu",
    "r": "ere",
    "rr": "erre",
    "s": "ese",
    "t": "te",
    "v": "uve",
    "w": "doble ve",
    "x": "equis",
    "y": "ye",
    "z": "zeta"
  };

  function limitar(valor, min, max, defecto) {
    return typeof valor === "number" && isFinite(valor)
      ? Math.min(max, Math.max(min, valor))
      : defecto;
  }

  function sanearTexto(texto) {
    if (texto === null || texto === undefined) return "";
    return String(texto)
      .replace(/<[^>]+>/g, " ")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizarEspanol(texto, opciones) {
    const opts = opciones || {};
    const limpio = sanearTexto(texto);
    if (!limpio) return "";

    // El campo "decir" de silabas.js es la fuente autoritativa de audio
    // (incluye la "h" muda anti-deletreo afinada por el autor).
    if (opts.modo === "frase" || !opts.modo) {
      return limpio
        .replace(/([,;:])(?=[\p{L}\p{N}])/gu, "$1 ")
        .replace(/\s+([.,;!?¿¡])/g, "$1");
    }

    const clave = limpio.toLowerCase().replace(/[.!?,;:]+$/g, "").trim();

    if (opts.modo === "letra" && LETRAS_AISLADAS[clave]) {
      return LETRAS_AISLADAS[clave];
    }
    if (opts.modo === "silaba" && SILABAS_FONETICAS[clave]) {
      return SILABAS_FONETICAS[clave];
    }

    return limpio
      .replace(/([,;:])(?=[\p{L}\p{N}])/gu, "$1 ")
      .replace(/\s+([.,;!?¿¡])/g, "$1");
  }

  // La h es siempre muda en espanol. Con una voz de respaldo no espanola,
  // las grafias anti-deletreo ("dáh.", "haih.", "hola") se pronunciarian
  // con aspiracion /h/; aqui se eliminan solo para ese caso.
  function quitarHParaVozNoEspanola(texto) {
    return String(texto)
      .replace(/\bh(?=[aeiouáéíóúüAEIOUÁÉÍÓÚÜ])/g, "")
      .replace(/h\b/g, "");
  }

  function esVozEspanola(utterance, prefijo) {
    if (prefijo !== "es") return true;
    // audio.js asigna siempre una voz espanola cuando existe; si no hay voz
    // asignada, el navegador usara la voz por defecto del sistema (muchas veces inglesa).
    return !!(utterance.voice && /^es/i.test(utterance.voice.lang || ""));
  }

  function prepararUtterance(utterance, textoOriginal, opciones, tasaBase) {
    const opts = opciones || {};
    const idioma = opts.lang || utterance.lang || "es-ES";
    const prefijo = idioma.slice(0, 2).toLowerCase();
    const limpio = sanearTexto(textoOriginal);

    utterance.lang = idioma;
    utterance.pitch = limitar(opts.pitch, 0, 2, 1.0);
    utterance.volume = limitar(opts.volume, 0, 1, 1.0);

    if (prefijo === "zh") {
      utterance.text = limpio;
      utterance.rate = limitar(
        typeof opts.rate === "number" ? opts.rate : tasaBase, 0.1, 10, 0.9
      );
      return utterance;
    }

    let textoNormalizado = normalizarEspanol(limpio, opts);
    if (prefijo === "es" && !esVozEspanola(utterance, prefijo)) {
      textoNormalizado = quitarHParaVozNoEspanola(textoNormalizado);
    }
    utterance.text = textoNormalizado;

    const esCorto = textoNormalizado.replace(/[.!?]/g, "").trim().length <= 4;
    const rateSolicitado = limitar(
      typeof opts.rate === "number" ? opts.rate : tasaBase, 0.1, 10, 0.95
    );
    utterance.rate = esCorto ? Math.min(rateSolicitado, 0.88) : rateSolicitado;

    return utterance;
  }

  global.LE = global.LE || {};
  global.LE.pronunciacionPro = {
    SILABAS_FONETICAS,
    LETRAS_AISLADAS,
    sanearTexto,
    normalizarEspanol,
    quitarHParaVozNoEspanola,
    prepararUtterance
  };
})(window);
