# Language support

English is the working language of TraceDocs. Use English for source comments, identifiers, diagnostics, documentation, examples, screenshots, package instructions, commits and pull requests. Preserve localized product text, language rules, verbatim sources, benchmark fixtures, recorded evidence and third-party material in their original languages.

## Choose a language

| Surface | English | Spanish |
| --- | --- | --- |
| [Policy review](policy-review.md) | [Default](http://127.0.0.1:3000/TraceDocs/#demo) or `TraceDocs.html` | [Spanish example](http://127.0.0.1:3000/TraceDocs/?lang=es#demo) or choose **ES** |
| Studio on the local server | [Default](http://127.0.0.1:3000/TraceDocs/studio/) or [explicit English](http://127.0.0.1:3000/TraceDocs/studio/?lang=en) | [Explicit Spanish](http://127.0.0.1:3000/TraceDocs/studio/?lang=es) |
| [Offline demo](../demo/README.md) | Open `TraceDocs-Next.html` | Open the **EN** menu and select **ES** |
| CLI sample | `node scripts/tracedocs.mjs demo` or `demo en` | `node scripts/tracedocs.mjs demo es` |
| Source input | [audit-en.json](../examples/audit-en.json) | [audit-es.json](../examples/audit-es.json) |
| Studio reference | [English screenshot](../media/studio-en.png) | [Spanish localization screenshot](../media/studio-es.png) |

An unqualified Studio URL opens in English regardless of browser language. The language selector controls interface labels and text reports. On the built-in example it also loads and evaluates the corresponding synthetic documents. On a user audit the selector preserves the supplied documents, answer and existing evidence. It does not translate source material.

## Keep evidence tied to the source language

For the first claim, both sample policies say 30 days on line 7. The English quote starts at UTF-16 offset 138 and ends before 179. The Spanish quote starts at 174 and ends before 238. Check the receipt against the input that produced it. A translated document has its own text digest and coordinates. Machine-readable status codes and tool names remain stable across locales.

```sh
mkdir -p data
node scripts/tracedocs.mjs demo es | node scripts/tracedocs.mjs audit > data/report-es.json
node scripts/tracedocs.mjs receipt c1 < data/report-es.json > data/c1-es.json
node scripts/tracedocs.mjs check --sources examples/audit-es.json < data/c1-es.json
```

## Maintain language support

Update both entries in the [label catalog](../public_src/studio/locale.js). Keep the [synthetic examples](../public_src/studio/example.js) aligned with the two source inputs. Keep [Olfi’s bilingual fixtures](../acceptance/README.md) frozen. Add a new case to study a new behavior.

After a build, run `node --test tests/cli.test.mjs`, `npm run test:studio` and `npm run test:portable`. Set `TRACEDOCS_SCREENSHOTS` to a directory outside the repository to capture Studio views during the browser test. Check the language switch, highlighted quotes, tap targets and the narrowest mobile layout. Use English for the main documentation captures.
