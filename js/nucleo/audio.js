// leer-espanol-zh/js/nucleo/audio.js
/* ============================================================
   MODULO DE AUDIO
   Sintesis de voz del navegador (espanol y chino mandarin)
   ============================================================ */
window.LE = window.LE || {};

LE.audio = (function () {

  var sintetizador = window.speechSynthesis || null;
  var voces = [];
  var listo = false;
  var elementoActivo = null;
  var demora = null;
  var alCambiarVoces = null;

  function quitarResaltado(elemento) {
    if (elemento && elemento.classList) elemento.classList.remove('hablando');
    if (elementoActivo === elemento) elementoActivo = null;
  }

  function actualizarVoces() {
    if (!sintetizador) {
      if (!listo) {
        listo = true;
        if (alCambiarVoces) alCambiarVoces();
      }
      return;
    }

    var nuevas = sintetizador.getVoices() || [];
    var firma = nuevas.map(function (v) { return v.name + '|' + v.lang; }).join(';');
    var firmaAnterior = voces.map(function (v) { return v.name + '|' + v.lang; }).join(';');
    voces = nuevas;

    if (!listo || firma !== firmaAnterior) {
      listo = true;
      if (alCambiarVoces) alCambiarVoces();
    }
  }

  function iniciar(alCerrar) {
    alCambiarVoces = alCerrar || null;
    if (!sintetizador) {
      actualizarVoces();
      return;
    }

    actualizarVoces();
    sintetizador.onvoiceschanged = actualizarVoces;
    // Chrome/Edge cargan las voces de forma asincrona incluso sin eventos
    setTimeout(actualizarVoces, 600);
  }

  function vocesEspanol() {
    return voces.filter(function (v) { return /^es/i.test(v.lang); });
  }

  function hayVozEspanol() {
    return vocesEspanol().length > 0;
  }

  function vozPreferida(prefijo) {
    var nombre = (LE.estado && LE.estado.datos && LE.estado.datos.config && LE.estado.datos.config.voz) || '';
    var codigo = /^[a-z]{2}$/.test(prefijo) ? prefijo : 'es';
    var candidatas = voces.filter(function (v) {
      return v.lang && v.lang.toLowerCase().indexOf(codigo) === 0;
    });

    if (codigo === 'es' && nombre) {
      var elegida = candidatas.filter(function (v) { return v.name === nombre; })[0]
        || voces.filter(function (v) { return v.name === nombre; })[0];
      if (elegida) return elegida;
    }
    return candidatas[0] || null;
  }

  function hablar(texto, opciones) {
    opciones = opciones || {};
    if (!sintetizador || texto === null || texto === undefined || String(texto).trim() === '') return false;

    if (demora !== null) {
      clearTimeout(demora);
      demora = null;
    }
    quitarResaltado(elementoActivo);

    var idioma = opciones.lang || 'es-ES';
    var prefijo = String(idioma).slice(0, 2).toLowerCase();
    var voz = vozPreferida(prefijo);
    var tasaConfig = (LE.estado && LE.estado.datos && LE.estado.datos.config && LE.estado.datos.config.velocidad) || 0.65;
    var tasaBase = typeof opciones.rate === 'number' ? opciones.rate : (prefijo === 'zh' ? 0.9 : tasaConfig);

    var u = new SpeechSynthesisUtterance(String(texto));
    u.lang = idioma;
    if (voz) u.voice = voz;

    if (LE.pronunciacionPro && typeof LE.pronunciacionPro.prepararUtterance === 'function') {
      LE.pronunciacionPro.prepararUtterance(u, texto, opciones, tasaBase);
    } else {
      u.rate = tasaBase;
      u.pitch = 1;
      u.volume = 1;
    }

    if (opciones.elemento) {
      elementoActivo = opciones.elemento;
      opciones.elemento.classList.add('hablando');
    }

    function terminar() {
      quitarResaltado(opciones.elemento);
    }
    u.onend = terminar;
    u.onerror = terminar;

    sintetizador.cancel();
    if (sintetizador.paused) sintetizador.resume();

    // Evita que cancel() + speak() en el mismo tick silencie al utterance en Chrome
    demora = setTimeout(function () {
      demora = null;
      sintetizador.speak(u);
    }, 30);

    return true;
  }

  function parar() {
    if (demora !== null) {
      clearTimeout(demora);
      demora = null;
    }
    quitarResaltado(elementoActivo);
    if (sintetizador) sintetizador.cancel();
  }

  function disponible() {
    return !!sintetizador;
  }

  return {
    iniciar: iniciar,
    hablar: hablar,
    parar: parar,
    disponible: disponible,
    hayVozEspanol: hayVozEspanol,
    vocesEspanol: vocesEspanol,
    todas: function () { return voces; },
    estaListo: function () { return listo; }
  };
})();
