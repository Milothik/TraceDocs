// Intentionally synthetic. The UI computes every result with the same evaluator
// used on uploads. Edits invalidate the example and all prior results.
const samples = {
  en: {
    documents: [
      {
        id: 'policy',
        name: 'Retention policy.md',
        text: `# Data retention policy

This policy defines how long service records remain available to workspace administrators.

## 1. Audit history

The service keeps audit logs for 30 days.
Only administrators can view the activity history.

## 2. Data exports

Exports are encrypted at rest.
A download link expires after 24 hours.

## 3. Account closure

Backups are deleted after 60 days if no legal hold applies.`,
      },
      {
        id: 'guide',
        name: 'Export guide.md',
        text: `# Workspace export guide

Administrators can request a copy of workspace records from the settings menu.

## 1. Requesting an export

Choose the date range before requesting an archive.
The export includes an index of all archived records.

## 2. Data exports

Exports are encrypted at rest.
The requestor receives a link by email.

## 3. Troubleshooting

Contact the administrator if a download fails.`,
        derivedFrom: ['policy'],
      },
    ],
    answer: `The service keeps audit logs for 90 days. [policy:4]
Exports are encrypted at rest. [guide:7]
Backups are deleted after 60 days.
All data is stored in Canada.
A download link expires after 24 hours. [guide:4]`,
  },
  es: {
    documents: [
      {
        id: 'policy',
        name: 'Política de retención.md',
        text: `# Política de retención de datos

Esta política define cuánto tiempo pueden consultar los registros quienes administran el espacio de trabajo.

## 1. Historial de auditoría

El servicio conserva los registros de auditoría durante 30 días.
Solo los administradores pueden consultar el historial de actividad.

## 2. Exportación de datos

Las exportaciones se cifran en reposo.
El enlace de descarga caduca a las 24 horas.

## 3. Cierre de la cuenta

Las copias de seguridad se eliminan a los 60 días si no hay una orden de conservación.`,
      },
      {
        id: 'guide',
        name: 'Guía de exportación.md',
        text: `# Guía de exportación

Los administradores pueden solicitar una copia de los registros desde el menú de configuración.

## 1. Solicitar una exportación

Selecciona el intervalo de fechas antes de solicitar un archivo.
La exportación incluye un índice de todos los registros archivados.

## 2. Exportación de datos

Las exportaciones se cifran en reposo.
El solicitante recibe un enlace por correo electrónico.

## 3. Solución de problemas

Si la descarga falla, contacta con el administrador.`,
        derivedFrom: ['policy'],
      },
    ],
    answer: `El servicio conserva los registros de auditoría durante 90 días. [policy:4]
Las exportaciones se cifran en reposo. [guide:7]
Las copias de seguridad se eliminan a los 60 días.
Todos los datos se almacenan en Canadá.
El enlace de descarga caduca a las 24 horas. [guide:4]`,
  },
};

export function example(language) {
  return structuredClone(samples[language] || samples.en);
}
