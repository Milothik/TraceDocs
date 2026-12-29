# TraceDocs Next en diez preguntas

[Descargar la demo](https://raw.githubusercontent.com/Milothik/TraceDocs/refs/heads/codex/tracedocs-next/demo/TraceDocs-Next-portatil.zip) · [Volver a la portada de Next](../README.md) · [Consultar resultados](../BENCHMARK_RESULTS.md)

Versión de desarrollo 0.8.0-dev. Revisión del 29 de diciembre de 2026.

## 1. ¿Dónde dice eso la fuente?

Un agente responde que el servicio conserva registros durante **90 días**. Al abrir la referencia, la política indica **30 días**. TraceDocs permite inspeccionar la frase original, su ubicación, el documento y el método que detectó el desacuerdo.

![La primera afirmación del ejemplo y la línea 7 de la fuente](../media/studio-es.png)

La captura muestra el [ejemplo sintético en español](../examples/audit-es.json). El navegador calcula la auditoría al abrirlo.

## 2. ¿Puede ser correcta la respuesta y estar mal la cita?

Sí. En la afirmación 05 el enlace caduca a las 24 horas. La guía citada en `guide:4` no acredita ese plazo. La política sí lo recoge en `policy:8`. El agente necesita saber qué dato corregir y qué referencia sustituir. Por eso cada afirmación y cada cita tienen su propia evaluación.

## 3. ¿Dos documentos equivalen a dos confirmaciones?

La guía y la política indican que las exportaciones se cifran en reposo. La guía declara que deriva de la política. TraceDocs conserva ambos pasajes y registra un origen conocido. Si se retira esa familia de fuentes, desaparece el respaldo. Puede haber dependencias desconocidas.

![Dos relaciones de respaldo y sus ubicaciones en el grafo](../media/graph.png)

[Cómo se agrupan fuentes y versiones](architecture.md#source-identity-and-coordinates)

## 4. ¿Qué puede comprobar otro revisor?

El recibo de la afirmación 01 incluye el texto de la cita, la línea 7 y el intervalo de 174 a 238, con el extremo final excluido. Son posiciones UTF-16 en el texto extraído. Con los originales, el revisor puede cotejar las huellas SHA-256 de los dos textos y comprobar la cita. Un recibo carece de firma. La autoría y el significado requieren revisión independiente.

[Repetir la verificación sin conexión](cli.md) · [Esquema de recibo](../schemas/receipt.schema.json)

## 5. ¿Cómo lo usa un agente?

El [ejemplo de cliente MCP](../examples/agent.mjs) estima 100 pares, verifica las cinco afirmaciones, solicita una página de evidencia, recupera el fragmento original y elimina la copia temporal. La retención es opcional, con un máximo de 15 minutos. El cliente puede guardar sus propias copias.

[Referencia de las siete herramientas](mcp.md) · [Cliente HTTP con progreso](../examples/http.mjs)

## 6. ¿Qué se pierde al evaluar menos?

En la prueba sintética de 240 casos, cada método tuvo acceso a los mismos documentos. Las llamadas de esta tabla son evaluaciones locales. No representan facturación de Jev.

| Modo | Llamadas locales | Evidencias recuperadas | Dictámenes correctos | Incompletos |
| --- | ---: | ---: | ---: | ---: |
| Auditoría | 4.860 | 154 de 260 | 154 de 240 | 0 |
| Equilibrado | 2.268 | 152 de 260 | 103 de 240 | 60 |
| Rápido | 2.160 | 143 de 260 | 103 de 240 | 60 |

Los dos métodos con vistas previas dejaron pares sin evaluar por completo. Incluso al encontrar una frase pertinente, la falta de cobertura puede impedir un dictamen definitivo. [Datos de la prueba](../benchmark/results/v1/test.json)

## 7. ¿Qué ocurrió con los artículos científicos?

Los 300 casos de desarrollo de SciFact contenían 366 frases de referencia en los resúmenes proporcionados. Las reglas locales evaluaron los 3.106 pares, pero no recuperaron ninguna de esas frases. Acertar una abstención puede contar como acierto de estado incluso cuando no se recupera evidencia.

| Evaluador | Frases recuperadas | Dictámenes correctos |
| --- | ---: | ---: |
| Reglas locales 1.1 | 0 de 366 | 112 de 300 |
| Inferencia textual directa | 42 de 366 | 132 de 300 |
| Inferencia con controles | 18 de 366 | 124 de 300 |

Los dos métodos con modelo registraron dos pares truncados. La evaluación utiliza un conjunto acotado de resúmenes. [Datos completos de SciFact](../benchmark/results/v1/external.json)

## 8. ¿Qué aportó Olfi?

El primer relevo añadió [24 casos bilingües](../acceptance/README.md) y pruebas de importación. El segundo aportó un método de búsqueda que combina palabras, secuencias de caracteres y texto cercano. Se puede usar después de la auditoría para decidir qué leer.

![El buscador alternativo propone coincidencias sin modificar el dictamen](../media/olfi-review.png)

A igual número de candidatos, con hasta cinco por caso, Olfi recuperó **257 de 366 frases** frente a **244 de 366** con BM25 de Next. La diferencia fue de 3,55 puntos porcentuales, con un intervalo del 95 % de 0,71 a 6,34 puntos. Con tres pasajes la ventaja fue incierta. Frente a la implementación BM25 de Olfi, el intervalo también incluyó cero. Falta medir si el revisor corrige mejor una respuesta. [Comparación reproducible](../experiments/olfi/README.md)

## 9. ¿Qué información recibe Jev?

La demo portátil funciona localmente. Cuando un operador habilita Jev y el cliente lo pide con presupuesto, el servidor envía la afirmación y el pasaje o grupo de extractos a TypeSafe. Jev evalúa las vistas previas sin filtro léxico previo. TraceDocs señala la cobertura y conserva las observaciones. Las señales del modelo carecen de calibración como probabilidad de verdad.

[Condiciones y límites de Jev](research/jev.md) · [Privacidad](../SECURITY.md)

## 10. ¿Está listo para 1.0?

La versión actual permite comprobar citas y repetir auditorías locales. Quedan por validar la utilidad para agentes en tareas reales, las inferencias entre documentos, la lectura de tablas y los resultados en casos inéditos revisados por personas. La instalación pública observada difiere de las revisiones originales en Git. La rama de desarrollo se mantiene separada de producción.

[Hoja de ruta](../ROADMAP.md) · [Recuperación](recovery.md) · [Volver a la demo](../demo/README.md)
