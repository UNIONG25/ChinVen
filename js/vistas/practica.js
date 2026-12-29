// leer-espanol-zh/js/vistas/practica.js
/* ============================================================
   MODULO DE PRACTICA
   Juego de 8 preguntas con dos modos:
   - auditivo: escucha el audio y elige la escritura correcta
   - visual: sin voces disponibles, mira el chino y elige la palabra
   ============================================================ */
window.LE = window.LE || {};
LE.practica = (function () {

  var esc = LE.util.esc;

  // Estado interno de la ronda actual
  var ronda = {
    modo: 'silabas',
    preguntas: [],
    indice: 0,
    aciertos: 0,
    bloqueado: false,
    forzarVisual: false,
    finalizada: false
  };

  var temporizador = null;

  function cancelarTemporizador() {
    if (temporizador !== null) {
      clearTimeout(temporizador);
      temporizador = null;
    }
  }

  function audioDisponible() {
    return LE.audio.disponible() && LE.audio.hayVozEspanol();
  }

  /* ------------------------------------------------------------
     BLOQUE 1: CONSTRUCCION DEL BANCO DE PREGUNTAS
     Incluye el campo "decir" con la pronunciacion forzada.
     Se descartan homofonos (seseo: sa/za, se/ce, si/ci, so/zo, su/zu)
     para que el audio nunca tenga dos respuestas validas.
     ------------------------------------------------------------ */
  function bancoSilabas() {
    var lista = [];
    var dichos = {};

    LE.datos.familias.forEach(function (f) {
      f.silabas.forEach(function (s) {
        if (s.ap) return;
        var texto = s.s.split('/')[0].trim();
        if (texto.indexOf('+') >= 0) return;

        var decir = s.decir || (texto + '.');
        var claveAudio = decir.toLowerCase().replace(/[.!?,;:]+$/g, '').trim();
        if (dichos[claveAudio]) return;
        dichos[claveAudio] = true;

        lista.push({ clave: texto, decir: decir, apoyo: s.hz + ' ' + s.py });
      });
    });
    return lista;
  }

  function bancoPalabras() {
    return LE.datos.categorias.reduce(function (lista, c) {
      return lista.concat(c.palabras.map(function (p) {
        return { clave: p.es, decir: p.es, apoyo: p.dibujo + ' ' + p.zh };
      }));
    }, []);
  }

  function construirRonda() {
    cancelarTemporizador();
    var banco = ronda.modo === 'silabas' ? bancoSilabas() : bancoPalabras();
    var elegidas = LE.util.muestra(banco, Math.min(8, banco.length));

    ronda.preguntas = elegidas.map(function (item) {
      var distractores = LE.util.muestra(
        banco.filter(function (x) { return x.clave !== item.clave; }), 2
      );
      return {
        correcta: item,
        opciones: LE.util.muestra([item].concat(distractores))
      };
    });

    ronda.indice = 0;
    ronda.aciertos = 0;
    ronda.bloqueado = false;
    ronda.finalizada = false;
  }

  /* ------------------------------------------------------------
     BLOQUE 2: RENDERIZADO DE LA PAGINA
     Usa p.correcta.decir para el audio del boton y la reproduccion
     ------------------------------------------------------------ */
  function vista() {
    ronda.forzarVisual = !audioDisponible();

    var html = '<h2>Práctica</h2>';
    html += '<div class="nota-libro">' +
      (ronda.forzarVisual
        ? 'No hay voz en español instalada. Se activó el modo visual: mire el chino y elija la palabra española.'
        : 'Escuche el audio y seleccione la escritura correcta. Ocho preguntas por ronda.') +
      '</div>';

    html += '<div class="barra-grupo" style="margin-bottom:12px">' +
      '<span class="etiqueta">Contenido</span>' +
      '<select id="selModo" aria-label="Contenido de la práctica">' +
      '<option value="silabas"' + (ronda.modo === 'silabas' ? ' selected' : '') + '>Sílabas</option>' +
      '<option value="palabras"' + (ronda.modo === 'palabras' ? ' selected' : '') + '>Palabras</option>' +
      '</select>' +
      '<button type="button" class="btn-mini" id="btnNuevaRonda">Nueva ronda</button>' +
      '</div>';

    html += '<div id="zonaJuego"></div>';
    return html;
  }

  function pintarPregunta() {
    var zona = document.getElementById('zonaJuego');
    if (!zona) return;

    if (ronda.indice >= ronda.preguntas.length) {
      if (!ronda.finalizada) {
        ronda.finalizada = true;
        LE.estado.guardarPuntaje(ronda.aciertos);
      }
      zona.innerHTML =
        '<div class="practica-caja">' +
        '<p class="practica-pregunta">Resultado: ' + ronda.aciertos + ' / ' + ronda.preguntas.length + '</p>' +
        '<p class="detalle">' + (ronda.aciertos >= 6 ? 'Muy bien, puede pasar a la siguiente lección.' : 'Escuche de nuevo el audio e intente otra vez.') + '</p>' +
        '<p class="detalle">Mejor puntaje: ' + (LE.estado.datos.progreso.mejorPuntaje || 0) +
        (ronda.aciertos > 0 && ronda.aciertos >= (LE.estado.datos.progreso.mejorPuntaje || 0) ? ' &middot; <strong>Mejor puntaje</strong>' : '') +
        '</p>' +
        '<button type="button" class="btn-nav" id="btnNuevaRonda2">Otra ronda</button>' +
        '</div>';
      return;
    }

    var p = ronda.preguntas[ronda.indice];
    var html = '<div class="practica-caja">';
    html += '<p class="detalle">Pregunta ' + (ronda.indice + 1) + ' / ' + ronda.preguntas.length + '</p>';

    if (ronda.forzarVisual) {
      html += '<p class="practica-pregunta">' + esc(p.correcta.apoyo) + '</p>';
      html += '<p class="detalle">Seleccione la palabra española correspondiente</p>';
    } else {
      html += '<p class="practica-pregunta">Escuche y elija</p>';
      html += '<button type="button" class="btn-sonido" id="btnRepetir" data-decir="' +
              esc(p.correcta.decir) + '">\u25B6 Repetir</button>';
    }

    html += '<div class="opciones">';
    p.opciones.forEach(function (op) {
      html += '<button type="button" class="opcion" data-respuesta="' + esc(op.clave) + '">' + esc(op.clave) + '</button>';
    });
    html += '</div>';

    html += '<p class="marcador" id="marcador">Aciertos: ' + ronda.aciertos + '</p>';
    html += '</div>';

    zona.innerHTML = html;
    ronda.bloqueado = false;

    if (!ronda.forzarVisual && p.correcta.decir) {
      LE.audio.hablar(p.correcta.decir);
    }
  }

  /* ------------------------------------------------------------
     BLOQUE 3: RESPUESTA DEL ALUMNO
     ------------------------------------------------------------ */
  function responder(boton) {
    if (ronda.bloqueado || ronda.finalizada) return;
    ronda.bloqueado = true;

    var p = ronda.preguntas[ronda.indice];
    var elegida = boton.getAttribute('data-respuesta');
    var acerto = elegida === p.correcta.clave;

    if (acerto) {
      ronda.aciertos++;
      boton.classList.add('bien');
    } else {
      boton.classList.add('mal');
      Array.prototype.forEach.call(document.querySelectorAll('.opcion'), function (b) {
        if (b.getAttribute('data-respuesta') === p.correcta.clave) b.classList.add('bien');
      });
    }

    if (!ronda.forzarVisual && p.correcta.decir) {
      LE.audio.hablar(p.correcta.decir);
    }

    var marcador = document.getElementById('marcador');
    if (marcador) marcador.textContent = 'Aciertos: ' + ronda.aciertos;

    temporizador = setTimeout(function () {
      temporizador = null;
      ronda.indice++;
      pintarPregunta();
    }, 1400);
  }

  /* ------------------------------------------------------------
     BLOQUE 4: MONTAJE Y DELEGACION INTERNA
     El listener del contenedor se conecta una sola vez para evitar
     acumulaciones al volver a la pagina de practica.
     ------------------------------------------------------------ */
  function montar(contenedor) {
    cancelarTemporizador();
    contenedor.innerHTML = vista();
    construirRonda();
    pintarPregunta();

    var sel = document.getElementById('selModo');
    if (sel) {
      sel.addEventListener('change', function () {
        ronda.modo = sel.value;
        LE.audio.parar();
        construirRonda();
        pintarPregunta();
      });
    }

    if (!contenedor.__lePracticaListener) {
      contenedor.__lePracticaListener = true;
      contenedor.addEventListener('click', function (ev) {
        var t = ev.target && ev.target.closest ? ev.target.closest('button') : ev.target;
        if (!t) return;
        if (t.id === 'btnNuevaRonda' || t.id === 'btnNuevaRonda2') {
          LE.audio.parar();
          construirRonda();
          pintarPregunta();
          return;
        }
        if (t.classList.contains('opcion')) responder(t);
      });
    }
  }

  // Llamado cuando el navegador termina de cargar las voces del sistema
  function refrescarAudio() {
    var antes = ronda.forzarVisual;
    ronda.forzarVisual = !audioDisponible();
    if (antes !== ronda.forzarVisual && document.getElementById('zonaJuego')) {
      cancelarTemporizador();
      if (ronda.forzarVisual) LE.audio.parar();
      pintarPregunta();
    }
  }

  return {
    montar: montar,
    refrescarAudio: refrescarAudio,
    bancoSilabas: bancoSilabas,
    bancoPalabras: bancoPalabras
  };
})();
