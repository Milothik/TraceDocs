# Prueba TraceDocs Next sin instalar

[Descargar el ZIP portátil para ordenador](https://raw.githubusercontent.com/Milothik/TraceDocs/refs/heads/codex/tracedocs-next/demo/TraceDocs-Next-portatil.zip)

Extrae el ZIP y abre **TraceDocs-Next.html** con Chrome o Chromium reciente. La aplicación arranca en español. Puedes cambiar de idioma con **ES**. Si GitHub muestra una vista del archivo, pulsa **Download raw file**.

El ZIP contiene únicamente el HTML con sus licencias y las [instrucciones](LEEME.txt). El ejemplo sintético se calcula en tu navegador. No hace falta configurar un servidor ni disponer de una clave. La versión portátil usa reglas locales. Para entender su alcance, consulta la [presentación](../docs/presentacion.md) y las [mediciones](../BENCHMARK_RESULTS.md).

[Huellas SHA-256 del ZIP y su contenido](SHA256SUMS). Contrástalas con una copia de confianza. La huella comprueba igualdad de bytes. Por sí sola no certifica el origen de los archivos.

## Cómo regenerar y verificar la copia

Desde la raíz del proyecto con Node 24, Python 3 y las dependencias de npm ci, ejecuta lo siguiente.

```sh
npm run portable
python3 scripts/package-demo.py --check
```

Para actualizar intencionadamente el ZIP tras un cambio de Studio, ejecuta `npm run test:portable` y `node tests/portable-browser.mjs --file` con el navegador de Playwright instalado. Después ejecuta `python3 scripts/package-demo.py` y repite la verificación. El empaquetador solo incluye los dos archivos declarados. La comprobación compara los bytes descomprimidos con la compilación local y cada huella con el manifiesto.

[Volver al README](../README.md) · [Ver la guía técnica en inglés](../docs/en.md)
