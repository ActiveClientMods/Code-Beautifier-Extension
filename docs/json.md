# JSON

`.json` files get the same view as XML and YAML, and the browser's own JSON viewer is replaced. What works in every language is described in [Using it](usage.md).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/json-dark.png">
  <img alt="An API response with the first open order selected by a JSONPath filter" src="images/json-light.png">
</picture>

## What the view shows

- **Highlighting:** keys, strings, numbers and keywords each get their own colour, and every object and array folds to `"key": { … }`.
- **Values as written:** numbers and strings stay exactly as written, so `1.50`, `9007199254740993` and escapes in strings are not changed by Copy.
- **Copy text** gives a value without quotes or escapes.
- **Copy as YAML** converts the whole file from the toolbar, or the selected value from the status bar. It is off in a file with an error.
- **Broken files:** what was read up to the error is shown, and the error is marked, under a banner with its line and column.

## Paths and queries

Paths, queries and filters work as in [YAML](yaml.md#paths-and-queries), such as `$.dependencies.zod` or `$[?(@.status == 'open')].id`. A value at the top without a key, such as the object that holds the whole file, is what `$` stands for, so paths start inside it.

## Limitations

- In Firefox, JSON files and responses need Firefox's own JSON viewer turned off, see [Firefox](install.md#firefox).
- JSON with comments or trailing commas (JSONC, as in VS Code settings) is not valid JSON, so it shows the first comment or comma as the error.
- JSONPath filters hold one comparison, without `&&` or `||`.

## Samples

| File | What it shows |
| --- | --- |
| `package-manifest.json` | A package manifest: scripts, dependencies, an empty array |
| `api-response.json` | An array of orders at the top, for queries such as `$[?(@.status == 'open')]` |
| `json-features.json` | Escapes, numbers written in every way JSON allows, empty and nested objects and arrays, unusual keys, a long string |
| `broken-json-trailing-comma.json` | A comma after the last item of an array |
