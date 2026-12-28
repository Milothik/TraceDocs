# TraceDocs Next — conjunto de aceptación de transición
28/12/2026. **24 casos sintéticos originales, manualmente especificados, 12 ES + 12 EN.** No es un benchmark de precisión real, no sustituye los 500 casos de investigación ni una evaluación con Jev. No se realizaron llamadas evaluadoras.

## Propósito
Separar cuatro cuestiones: (1) estado de respaldo de una afirmación, (2) corrección de sus citas, (3) evidencia exacta y ubicación en el texto original, (4) cobertura/abstención. Así no se premia una respuesta acertada con una cita falsa.

## Formato
`acceptance_cases.jsonl`: un objeto por línea, documentos sintéticos, texto literal y SHA-256, grupo de procedencia, afirmación, citas que deben auditarse, estado de referencia, fragmentos esperados con offsets de puntos Unicode y de unidades UTF-16 (intervalos semiabiertos), papel del fragmento y notas. En caso de fuentes repetidas, el ordinal cuenta desde 1; verificar ocurrencia, no sólo igualdad del texto. No mostrar el campo `expected` a un modelo. No confundir etiqueta del fixture con probabilidad de verdad.
`build_acceptance.py`: regenera corpus y valida la consistencia de las citas. `acceptance_manifest.json`: hash y recuentos, cero evaluaciones semánticas.

## Integración propuesta
Adaptar un runner a la API de Next; suministrar documentos, afirmación y provided_citations, guardar respuesta completa, comparar estados, precisión y recall de spans, exactitud de cita separadamente. No exact-match de redacción libre. Para EVALUATION_INCOMPLETE inducir límite de presupuesto con test independiente y verificar que no se convierta en INSUFFICIENT_EVIDENCE. En salidas ambiguas exigir evidencia de ambos lados o pregunta aclaratoria. En partial support exigir que se separen las dos afirmaciones atómicas. No considerar duplicados independientes por recuento: comparar provenance_group. Adoptar un mapeo explícito de etiquetas de cita propias de los fixtures a estados de Next. 

## Métricas que reportar
Por separado: estado de claim, exactitud de citas, recall de evidencia, falsos soportes, abstención, cobertura, llamadas reales y latencia. No calcular F1 global sin definir denominadores y política de spans alternativos. Las dos lenguas son pares mínimos de la misma lógica; no cuentan como 24 fenómenos independientes. No alterar los casos tras ver resultados; crear nuevos casos si hay ambigüedad o se requiere ajuste. El corpus es de desarrollo/aceptación, nunca test ciego final.
