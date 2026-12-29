// leer-espanol-zh/js/nucleo/estado.js
/* ============================================================
   MODULO DE ESTADO
   Configuracion del usuario y progreso guardado en localStorage
   ============================================================ */
window.LE = window.LE || {};

LE.estado = (function () {

  var CLAVE = 'LAN26_LECTURA_ES_ZH_V1';

  // Estructura por defecto del estado persistente
  function porDefecto() {
    return {
      config: {
        voz: '',
        velocidad: 0.65,
        escala: 1,
        verPinyin: true,
        verHanzi: true
      },
      progreso: {
        paginas: {},
        aprendidos: {},
        mejorPuntaje: 0
      }
    };
  }

  var datos = porDefecto();

  function esObjeto(valor) {
    return valor && typeof valor === 'object' && !Array.isArray(valor);
  }

  function sanitizarMapa(valor) {
    var limpio = {};
    if (!esObjeto(valor)) return limpio;
    Object.keys(valor).forEach(function (k) {
      if (k.length <= 128 && valor[k]) limpio[k] = true;
    });
    return limpio;
  }

  // Valida los valores persistidos para tolerar datos corruptos o versiones antiguas
  function sanitizar(leido) {
    var base = porDefecto();
    if (!esObjeto(leido)) return base;

    var cfg = esObjeto(leido.config) ? leido.config : {};
    var prog = esObjeto(leido.progreso) ? leido.progreso : {};

    base.config.voz = typeof cfg.voz === 'string' ? cfg.voz.slice(0, 200) : '';
    base.config.velocidad = typeof cfg.velocidad === 'number' && isFinite(cfg.velocidad)
      ? Math.min(1, Math.max(0.5, cfg.velocidad)) : 0.65;
    base.config.escala = typeof cfg.escala === 'number' && isFinite(cfg.escala)
      ? Math.min(1.8, Math.max(0.8, cfg.escala)) : 1;
    base.config.verPinyin = cfg.verPinyin !== false;
    base.config.verHanzi = cfg.verHanzi !== false;

    base.progreso.paginas = sanitizarMapa(prog.paginas);
    base.progreso.aprendidos = sanitizarMapa(prog.aprendidos);
    base.progreso.mejorPuntaje = typeof prog.mejorPuntaje === 'number' && isFinite(prog.mejorPuntaje)
      ? Math.max(0, Math.min(8, prog.mejorPuntaje)) : 0;

    return base;
  }

  function cargar() {
    try {
      var crudo = localStorage.getItem(CLAVE);
      if (crudo) datos = sanitizar(JSON.parse(crudo));
    } catch (e) {
      datos = porDefecto();
    }
    return datos;
  }

  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(datos));
    } catch (e) {
      // Se ignora: el uso en memoria sigue siendo funcional
    }
  }

  function setConfig(clave, valor) {
    if (!(clave in datos.config)) return;
    datos.config[clave] = valor;
    guardar();
  }

  function marcarPagina(id) {
    datos.progreso.paginas[id] = true;
    guardar();
  }

  function esVisitada(id) {
    return !!datos.progreso.paginas[id];
  }

  function toggleAprendido(clave) {
    if (datos.progreso.aprendidos[clave]) {
      delete datos.progreso.aprendidos[clave];
    } else {
      datos.progreso.aprendidos[clave] = true;
    }
    guardar();
    return !!datos.progreso.aprendidos[clave];
  }

  function esAprendido(clave) {
    return !!datos.progreso.aprendidos[clave];
  }

  function totalAprendidos() {
    return Object.keys(datos.progreso.aprendidos).length;
  }

  function guardarPuntaje(puntos) {
    if (puntos > (datos.progreso.mejorPuntaje || 0)) {
      datos.progreso.mejorPuntaje = puntos;
      guardar();
      return true;
    }
    return false;
  }

  function reiniciar() {
    datos.progreso = porDefecto().progreso;
    guardar();
  }

  return {
    datos: datos,
    cargar: cargar,
    guardar: guardar,
    setConfig: setConfig,
    marcarPagina: marcarPagina,
    esVisitada: esVisitada,
    toggleAprendido: toggleAprendido,
    esAprendido: esAprendido,
    totalAprendidos: totalAprendidos,
    guardarPuntaje: guardarPuntaje,
    reiniciar: reiniciar,
    sanitizar: sanitizar
  };
})();
