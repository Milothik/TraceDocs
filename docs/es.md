# TraceDocs Next · guía breve

TraceDocs contrasta una respuesta con una colección de documentos. Permite distinguir una contradicción de una cita mal colocada, revisar pasajes literales y llevarse el expediente de una sola afirmación. Es una rama de desarrollo. El ejemplo se calcula al abrir la aplicación.

![Afirmación de 90 días confrontada con los 30 de la fuente](../media/studio-es.png)

**[Descargar el ZIP de la demo](https://raw.githubusercontent.com/Milothik/TraceDocs/refs/heads/codex/tracedocs-next/demo/TraceDocs-Next-portatil.zip)**. Extráelo y abre TraceDocs-Next.html en Chrome o Chromium reciente. [Ver la presentación ilustrada](presentacion.md).

## Puesta en marcha para desarrolladores

Con Node.js 24 y Python 3, ejecuta desde la raíz del proyecto lo siguiente.

```sh
npm ci
npm run build
npm start
```

Abre [Studio en español](http://127.0.0.1:3000/TraceDocs/studio/?lang=es). El botón **Nueva auditoría** permite adjuntar fuentes y pegar una respuesta. Para trabajar sin servidor, genera el HTML con `npm run portable` y abre `dist/TraceDocs-Next.html`. Cierra la pestaña para descartar el trabajo en memoria. Las descargas y el portapapeles se conservan.

## Qué probar

* **01** muestra una afirmación de 90 días frente a una fuente de 30. Sigue la referencia hasta la línea original.
* **02** permite inspeccionar dos documentos en el grafo. Repetir el mismo origen no aporta una corroboración independiente.
* **03** omite una condición. **04** carece de respaldo y permite consultar pasajes para revisión manual.
* **05** tiene respaldo en otra parte, pero señala el pasaje equivocado. Exporta el recibo de una afirmación para conservar sus fuentes y su estado.

La cobertura cuenta los pares que se evaluaron por completo. Leer todo el texto no garantiza reconocer todos los hechos. Un recibo verifica correspondencias textuales cuando dispones del original y una referencia fiable. No certifica autoría ni verdad. El JSON completo incluye los textos de origen. Trátalo como información sensible.

## Repetir una auditoría

```sh
mkdir -p data
node scripts/tracedocs.mjs audit < examples/audit-es.json > data/informe.json
node scripts/tracedocs.mjs replay < data/informe.json
node scripts/tracedocs.mjs receipt c1 < data/informe.json > data/recibo.json
node scripts/tracedocs.mjs check --sources examples/audit-es.json < data/recibo.json
```

En la interfaz local no hacen falta claves. Los archivos con texto escaneado, tablas complejas, inferencias entre documentos y paráfrasis deben revisarse. El método local no recuperó las frases científicas anotadas en SciFact. Consulta [las mediciones](../BENCHMARK_RESULTS.md), [el trabajo de Olfi](../experiments/olfi/README.md) y [los pasos pendientes](../NEXT_STEPS.md).

## Para integrar o continuar el proyecto

Los [ejemplos de MCP](../examples/agent.mjs) y [HTTP](../examples/http.mjs) son ejecutables. En el repositorio encontrarás la [arquitectura y las reglas de decisión](architecture.md), [API](api.md), [MCP y WebMCP](mcp.md), [guía para agentes](agents.md), [esquemas JSON](../schemas/README.md), [seguridad y privacidad](../SECURITY.md), [despliegue](deployment.md), [recuperación](recovery.md), [contribuciones](../CONTRIBUTING.md) y [cambios](../CHANGELOG.md). La documentación técnica ampliada está en inglés.

La rama de trabajo es codex/tracedocs-next. Consulta [estado](../PROJECT_STATE.md), [decisiones](../DECISIONS.md), [investigación](../RESEARCH_LOG.md) y [hoja de ruta](../ROADMAP.md) para retomar una sesión. El despliegue público anterior difiere del código recuperado. Evita abrir archivos PDF de procedencia incierta allí hasta que el propietario verifique la actualización del lector.
