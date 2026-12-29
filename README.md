# TraceDocs Next

**¿Dónde dice eso el documento?** TraceDocs separa una respuesta en afirmaciones y muestra el pasaje que respalda, matiza o contradice cada una. Si falta evidencia, lo indica. Puedes comprobar la cita en la fuente y llevarte el resultado para revisarlo después.

**[Descargar la demo en español e inglés (ZIP, 746 KB)](https://raw.githubusercontent.com/Milothik/TraceDocs/refs/heads/codex/tracedocs-next/demo/TraceDocs-Next-portatil.zip)** · [Ver la presentación](docs/presentacion.md) · [English guide](docs/en.md)

> **Estás viendo TraceDocs Next 0.8.0-dev, del 29 de diciembre de 2026.** La portada de GitHub abre `main`, que conserva la versión anterior. Para volver aquí, entra en **Code**, pulsa el selector **main** y elige **codex/tracedocs-next**. También puedes guardar [este enlace directo al README](https://github.com/Milothik/TraceDocs/blob/codex/tracedocs-next/README.md).

![Captura real de la demo. La afirmación promete 90 días y la línea 7 del documento dice 30.](media/studio-es.png)

## Pruébalo en un minuto

1. **Descarga el ZIP**, extráelo y abre **TraceDocs-Next.html** con Chrome o Chromium reciente en un ordenador. Funciona sin conexión, sin cuenta y sin instalar herramientas. [Instrucciones y huellas de los archivos](demo/README.md).
2. **Pulsa 01**. La respuesta dice 90 días. La política dice 30. TraceDocs señala en rojo la frase exacta de la línea 7.
3. **Pulsa 02 y abre Grafo**. Dos documentos repiten una afirmación. Uno deriva del otro, así que ambos comparten un origen conocido.
4. **Pulsa 04 y elige Buscar pasajes similares**. Cambia a **Olfi** para explorar coincidencias. Puedes abrirlas sin alterar el dictamen.
5. **Pulsa 05 y revisa la cita**. El enlace sí caduca a las 24 horas, pero la respuesta cita el pasaje equivocado. Usa **Exportar** para guardar el recibo de una sola afirmación.

El [ejemplo es sintético](examples/audit-es.json) y la aplicación calcula sus resultados al abrirse. Con **Nueva auditoría** puedes añadir tus fuentes y pegar una respuesta. Los textos se procesan en el navegador. El informe completo contiene los documentos, así que guárdalo de forma privada.

[Ver el grafo](media/graph.png) · [Ver el buscador de Olfi](media/olfi-review.png) · [Ver la versión móvil](media/studio-mobile-reader.png) · [Abrir la guía en español](docs/es.md)

## Qué ha cambiado en GitHub

| Área | Qué puedes hacer ahora | Dónde comprobarlo |
| --- | --- | --- |
| Studio | Revisar respuestas en español e inglés, comparar documentos y seguir una cita hasta el original. | [Interfaz](public_src/studio) y [demo descargable](demo) |
| Evidencia | Distinguir una contradicción, una excepción omitida, una mala cita y una revisión incompleta. Consultar versiones, fechas y fuentes comunes. | [Motor](public_src/next) y [reglas de decisión](docs/architecture.md) |
| Auditoría independiente | Exportar un recibo, contrastarlo con el texto original y repetir el análisis local. | [Guía de verificación](docs/cli.md) y [esquemas JSON](schemas) |
| Agentes | Usar siete herramientas MCP y una API con progreso. Consultar solo los fragmentos necesarios y eliminar el informe temporal. | [Cliente MCP](examples/agent.mjs), [cliente HTTP](examples/http.mjs) y [WebMCP](docs/mcp.md) |
| Trabajo de Olfi | Repetir 24 casos bilingües y comparar el buscador de palabras y contexto con BM25. | [Primer relevo](acceptance) y [segundo relevo](experiments/olfi) |
| Investigación | Comparar versiones y métodos, estudiar errores y detectar regresiones con MeaningCI. | [Resultados completos](benchmark/results/v1) y [MeaningCI](docs/meaningci.md) |

[Comparar Next con main](https://github.com/Milothik/TraceDocs/compare/main...codex/tracedocs-next) · [Comparar con 0.7.0 RC1](https://github.com/Milothik/TraceDocs/compare/codex/tracedocs-0.7.0-rc1...codex/tracedocs-next) · [Historial de cambios](https://github.com/Milothik/TraceDocs/commits/codex/tracedocs-next/) · [Resumen por versión](CHANGELOG.md)

## Qué sabemos de los resultados

Se han medido **1.200 casos sintéticos y 300 afirmaciones científicas de SciFact**. Las reglas locales acertaron 154 de 240 dictámenes de la prueba sintética. En SciFact examinaron los 3.106 pares de afirmación y fragmento, pero **no recuperaron ninguna de las 366 frases de referencia**. Hay que revisar las paráfrasis y las conclusiones complejas.

En una tarea distinta, la de proponer pasajes para lectura manual, **Olfi recuperó 257 de las 366 frases frente a 244 con BM25 de Next**. Cada método propuso 1.410 candidatos, con un máximo de cinco por afirmación. La ventaja fue incierta con tres pasajes. Una sugerencia no demuestra que la afirmación tenga respaldo.

La versión portátil usa reglas locales. TypeSafe Jev sigue disponible con configuración explícita, sin filtro léxico previo y con presupuesto limitado. Sus señales no están calibradas como probabilidades de verdad. Esta rama sigue en desarrollo. La instalación pública y `main` conservan su versión anterior.

[Resultados y limitaciones](BENCHMARK_RESULTS.md) · [Cómo reproducirlos](benchmark/README.md) · [Estudio de Olfi](experiments/olfi/README.md) · [Evaluación de Jev](docs/research/jev.md) · [Investigación documental](docs/research/landscape.md)

## Para desarrolladores

Usa Node.js 24 (mínimo 22.13) y Python 3. Si solo quieres probar Studio, basta con la descarga del principio.

```sh
git clone --branch codex/tracedocs-next https://github.com/Milothik/TraceDocs.git
cd TraceDocs
npm ci
npm run build
npm start
```

Abre [Studio en español](http://127.0.0.1:3000/TraceDocs/studio/?lang=es) o [Studio en inglés](http://127.0.0.1:3000/TraceDocs/studio/?lang=en). La [interfaz clásica](http://127.0.0.1:3000/TraceDocs/) conserva su ruta. En otra terminal, desde la raíz del proyecto, puedes verificar el ejemplo sin conexión a un proveedor.

```sh
mkdir -p data
node scripts/tracedocs.mjs audit < examples/audit-es.json > data/informe.json
node scripts/tracedocs.mjs replay < data/informe.json
node scripts/tracedocs.mjs receipt c1 < data/informe.json > data/recibo.json
node scripts/tracedocs.mjs check --sources examples/audit-es.json < data/recibo.json
node examples/agent.mjs
```

El recibo comprueba el texto y sus posiciones. No acredita autoría ni garantiza la verdad del documento. Los PDF escaneados requieren revisión y el lector solo utiliza la capa de texto. Consulta [qué datos salen del dispositivo](SECURITY.md) antes de usar documentos sensibles.

| Quiero… | Documentación |
| --- | --- |
| Integrar TraceDocs | [API](docs/api.md) · [MCP](docs/mcp.md) · [Guía para agentes](docs/agents.md) · [Ejemplos](examples) |
| Instalar o recuperar una versión | [Despliegue](docs/deployment.md) · [Recuperación verificada](docs/recovery.md) · [Comparación inicial](docs/baseline.md) |
| Revisar la entrega | [Estado del proyecto](PROJECT_STATE.md) · [Pruebas reproducibles](CONTRIBUTING.md) · [Historial de investigación](RESEARCH_LOG.md) |
| Seguir desarrollando | [Instrucciones](AGENTS.md) · [Decisiones](DECISIONS.md) · [Hoja de ruta](ROADMAP.md) · [Próximos pasos](NEXT_STEPS.md) |

[Licencia MIT](LICENSE) · [Licencias de terceros](THIRD_PARTY_NOTICES.md) · [Documentación anterior](docs/classic.md)
