// leer-espanol-zh/tests/validar.js
/* ============================================================
   VALIDACION AUTOMATICA DEL PROYECTO (sin dependencias)
   Uso: node tests/validar.js
   ============================================================ */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const ORDEN_SCRIPTS = [
  "js/nucleo/util.js",
  "js/nucleo/estado.js",
  "js/nucleo/pronunciacion_pro.js",
  "js/nucleo/audio.js",
  "js/datos/letras.js",
  "js/datos/silabas.js",
  "js/datos/palabras.js",
  "js/vistas/vistas.js",
  "js/vistas/practica.js",
  "js/app.js",
  "js/nucleo/instrucciones_zh.js"
];

let fallos = 0;
let pruebas = 0;

function ok(condicion, mensaje) {
  pruebas++;
  if (!condicion) {
    fallos++;
    console.error("  [FAIL] " + mensaje);
  }
}

function seccion(nombre) {
  console.log("\n== " + nombre + " ==");
}

// ------------------------------------------------------------
// 1. Codificacion y sintaxis
// ------------------------------------------------------------
seccion("Codificacion y sintaxis");
const archivos = [];
function recorrer(dir) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entrada.name.endsWith(".bak")) continue;
    const ruta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) {
      if (entrada.name.startsWith("_backup")) continue;
      recorrer(ruta);
    } else {
      archivos.push(ruta);
    }
  }
}
recorrer(ROOT);

for (const ruta of archivos) {
  const buf = fs.readFileSync(ruta);
  const texto = buf.toString("utf8");
  ok(!texto.includes("\uFFFD"), "Caracter de reemplazo (mojibake) en " + path.relative(ROOT, ruta));
  if (ruta.endsWith(".js")) {
    try {
      new vm.Script(texto, { filename: ruta });
      ok(true, "");
    } catch (e) {
      ok(false, "Sintaxis invalida en " + path.relative(ROOT, ruta) + ": " + e.message);
    }
  }
}

// ------------------------------------------------------------
// 2. Cargar modulos en un sandbox minimo
// ------------------------------------------------------------
const almacenamiento = {};
const sandbox = {
  console,
  setTimeout,
  clearTimeout,
  localStorage: {
    getItem: (k) => (k in almacenamiento ? almacenamiento[k] : null),
    setItem: (k, v) => { almacenamiento[k] = String(v); }
  },
  document: {
    readyState: "loading",
    addEventListener: () => {},
    querySelectorAll: () => [],
    getElementById: () => null,
    body: null
  },
  window: null
};
sandbox.window = sandbox;
vm.createContext(sandbox);

for (const rel of ORDEN_SCRIPTS) {
  const code = fs.readFileSync(path.join(ROOT, rel), "utf8");
  try {
    vm.runInContext(code, sandbox, { filename: rel });
    ok(true, "");
  } catch (e) {
    ok(false, "Error al cargar " + rel + ": " + e.message);
  }
}

const LE = sandbox.LE;
ok(!!LE && !!LE.datos && !!LE.pronunciacionPro, "Modulos principales cargados");

// ------------------------------------------------------------
// 3. Integridad de datos didacticos
// ------------------------------------------------------------
seccion("Integridad de datos");
const d = LE.datos;

ok(d.vocales.length === 5, "Hay exactamente 5 vocales");
ok(new Set(d.vocales.map((v) => v.letra)).size === 5, "Vocales sin duplicados");
d.vocales.forEach((v) => ok(!!v.decir && !!v.ejemplo && !!v.hz, "Vocal completa: " + v.letra));

ok(new Set(d.consonantes.map((c) => c.letra)).size === d.consonantes.length, "Consonantes sin duplicados");
d.consonantes.forEach((c) =>
  ok(!!c.decir && !!c.ejemplo && !!c.ejemploZh && !!c.nota, "Consonante completa: " + c.letra)
);

const idsFamilias = d.familias.map((f) => f.id);
ok(new Set(idsFamilias).size === idsFamilias.length, "Familias silabicas sin duplicados");
d.familias.forEach((f) => {
  ok(!!f.titulo && !!f.tituloZh && !!f.nota && f.silabas.length > 0, "Familia completa: " + f.id);
  f.silabas.forEach((s) => ok(!!s.s && !!s.py && !!s.decir, "Silaba completa: " + f.id + "/" + s.s));
});

const idsCategorias = d.categorias.map((c) => c.id);
ok(new Set(idsCategorias).size === idsCategorias.length, "Categorias sin duplicados");
d.categorias.forEach((c) => {
  c.palabras.forEach((p) =>
    ok(!!p.es && !!p.sil && !!p.py && !!p.zh && !!p.dibujo, "Palabra completa: " + p.es)
  );
});
d.frases.forEach((f) => ok(!!f.es && !!f.zh && !!f.py, "Frase completa: " + f.es));
d.lecturas.forEach((l) =>
  ok(!!l.titulo && !!l.tituloZh && l.lineas.length > 0 &&
     l.lineas.every((x) => !!x.es && !!x.zh), "Lectura completa: " + l.titulo)
);

// Homofonos en el banco de practica auditiva (seseo: sa/za, se/ce, ...)
const banco = LE.practica.bancoSilabas();
const dichosBanco = {};
let colisionesBanco = 0;
banco.forEach((item) => {
  const clave = LE.pronunciacionPro.normalizarEspanol(item.decir, { modo: "frase" })
    .toLowerCase().replace(/[.!?,;:]+$/g, "").trim();
  if (dichosBanco[clave]) colisionesBanco++;
  dichosBanco[clave] = item.clave;
});
ok(colisionesBanco === 0, "Sin respuestas ambiguas por homofonia en la practica (" + colisionesBanco + ")");
ok(LE.practica.bancoPalabras().every((x) => !!x.decir), "Todas las palabras de practica tienen audio");

// ------------------------------------------------------------
// 4. Ortografia espanola (afecta al acento que produce el TTS)
// ------------------------------------------------------------
seccion("Ortografia espanola");
const textosEspanoles = [
  ...d.vocales.map((v) => v.ejemplo),
  ...d.consonantes.map((c) => c.ejemplo),
  ...d.consonantes.map((c) => c.decir),
  ...d.categorias.flatMap((c) => c.palabras.map((p) => p.es)),
  ...d.frases.map((f) => f.es),
  ...d.lecturas.map((l) => l.titulo),
  ...d.lecturas.flatMap((l) => l.lineas.map((x) => x.es))
].join("\n");

const erroresOrtograficos = [
  "mama", "papa", "bebe", "espanol", "Buenos dias", "Adios", "Si. / No.", "Los numeros"
];
erroresOrtograficos.forEach((palabra) =>
  ok(!new RegExp("\\b" + palabra.replace(".", "\\.") + "\\b").test(textosEspanoles),
    "Sin falta de tilde/ñ: " + palabra)
);

// ------------------------------------------------------------
// 5. Motor fonetico y compatibilidad con la afinacion del usuario
// ------------------------------------------------------------
seccion("Motor fonetico");
const todosDecir = [
  ...d.vocales.map((v) => v.decir),
  ...d.consonantes.map((c) => c.decir),
  ...d.familias.flatMap((f) => f.silabas.map((s) => s.decir)),
  ...d.categorias.flatMap((c) => c.palabras.map((p) => p.es)),
  ...d.frases.map((f) => f.es),
  ...d.lecturas.flatMap((l) => l.lineas.map((x) => x.es))
];

todosDecir.forEach((t) =>
  ok(LE.pronunciacionPro.normalizarEspanol(t, { modo: "frase" }).length > 0, "Audio no vacio: " + t)
);

// Las grafias con "h" muda afinadas para voz espanola se conservan intactas
ok(LE.pronunciacionPro.normalizarEspanol("dáh.", { modo: "frase" }) === "dáh.", "Conserva grafia afinada dáh.");
ok(LE.pronunciacionPro.quitarHParaVozNoEspanola("dáh.") === "dá.", "Voz de respaldo sin aspiración: dáh. -> dá.");
ok(LE.pronunciacionPro.quitarHParaVozNoEspanola("haih.") === "ai.", "Voz de respaldo sin aspiración: haih. -> ai.");
ok(LE.pronunciacionPro.quitarHParaVozNoEspanola("hola") === "ola", "Voz de respaldo: hola -> ola");

const u = { lang: "es-ES", pitch: 1, volume: 1, rate: 1 };
LE.pronunciacionPro.prepararUtterance(u, "dáh.", { lang: "es-ES" }, 0.65);
ok(u.text === "dá." && u.rate > 0.1 && u.rate <= 10, "prepararUtterance sin voz espanola asignada");

const uEs = { lang: "es-ES", voice: { lang: "es-ES", name: "Spanish" }, pitch: 1, volume: 1, rate: 1 };
LE.pronunciacionPro.prepararUtterance(uEs, "dáh.", { lang: "es-ES" }, 0.65);
ok(uEs.text === "dáh.", "prepararUtterance conserva afinacion con voz espanola");

// ------------------------------------------------------------
// 6. Resiliencia del estado persistente
// ------------------------------------------------------------
seccion("Resiliencia del estado");
const corrupto = LE.estado.sanitizar({
  config: { velocidad: 999, escala: -4, verPinyin: "no" },
  progreso: { paginas: null, aprendidos: ["a", "b"], mejorPuntaje: "x" }
});
ok(corrupto.config.velocidad === 1, "Velocidad acotada");
ok(corrupto.config.escala === 0.8, "Escala acotada");
ok(corrupto.config.verPinyin === true, "Booleano validado");
ok(typeof corrupto.progreso.paginas === "object" && corrupto.progreso.paginas !== null, "Mapa paginas saneado");
ok(typeof corrupto.progreso.aprendidos === "object" && !Array.isArray(corrupto.progreso.aprendidos), "Mapa aprendidos saneado");
ok(corrupto.progreso.mejorPuntaje === 0, "Puntaje saneado");

// ------------------------------------------------------------
// 7. HTML y orden de carga
// ------------------------------------------------------------
seccion("HTML y referencias");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const referencias = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
referencias.forEach((rel) =>
  ok(fs.existsSync(path.join(ROOT, rel)), "Recurso existe: " + rel)
);
ok(html.indexOf("js/nucleo/pronunciacion_pro.js") < html.indexOf("js/nucleo/audio.js"),
  "pronunciacion_pro.js se carga antes que audio.js");

console.log("\n" + (fallos === 0 ? "OK" : "FALLOS") + ": " + (pruebas - fallos) + "/" + pruebas + " comprobaciones");
process.exit(fallos === 0 ? 0 : 1);
