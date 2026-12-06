# YAML

`.yaml` and `.yml` files get the same view as XML. What works in every language is described in [Using it](usage.md).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/yaml-dark.png">
  <img alt="Kubernetes manifests with the web container selected by a JSONPath filter" src="images/yaml-light.png">
</picture>

## What the view shows

- **Highlighting:** keys, strings, numbers, keywords, anchors, tags and comments each get their own colour, and every map and list folds to `key: …`.
- **Several documents:** a file with several documents shows each one under its `---`, so it folds on its own.
- **Faithful copying:** Copy indents every level by the copy indentation and keeps comments, anchors, tags and quotes as written, so the copied text reads back the same.
- **Copy text** gives a value without quotes or escapes, and a block scalar as it reads.
- **Copy as JSON** converts the whole file from the toolbar, or the selected entry from the status bar. Comments are left out and aliases filled in. A file with several documents becomes a JSON list of them. Large integers stay exact. It is off in a file with an error.
- **Broken files:** everything that could be read is shown, under a banner with the first error.

## Paths and queries

Paths are JSONPath, such as `$.spec.containers[0].image`. **Copy path** writes them, and the search box goes to them.

| In the search box | What happens |
| --- | --- |
| A path starting with `$` | Goes to that entry and selects it with **Enter**. Keys come after `.` or in brackets, and list positions count from 0, such as `$.jobs.test.steps[2]` or `$.metadata.labels['app.kubernetes.io/name']`. |
| A query | `*` selects every entry, `..` searches at any depth and `[-1]` is the last item. A filter such as `[?(@.replicas > 1)]` compares a value with a string, a number, `true`, `false` or `null`, and `[?(@.ports)]` asks that a key is there. **Enter** and **Shift+Enter** step through what it finds. |

In a file with several documents, a path such as `$.spec` is looked up in each document and finds the entry in each one that has it.

## Limitations

- Copy changes indentation to the copy indentation. A comment in the middle of a line, such as between `-` and the map after it, moves to the end of that line. The values stay the same.
- On Linux, the browser downloads `.yaml` and `.yml` files instead of showing them, see [Troubleshooting](install.md#troubleshooting). macOS is not tested.
- The YAML library reports errors in English, whatever the language of the page.
- JSONPath filters hold one comparison, without `&&` or `||`.

## Samples

| File | What it shows |
| --- | --- |
| `kubernetes-app.yaml` | Four Kubernetes manifests in one file: several documents, anchors and aliases, a block scalar, lists of maps |
| `github-workflow.yml` | A GitHub Actions workflow: `${{ … }}` expressions, flow lists, literal and folded block scalars |
| `yaml-features.yaml` | Most of what YAML can say: every kind of scalar, tags, merge keys, block scalar indicators, complex keys, a long value |
| `broken-yaml-indentation.yaml` | A key indented one space too little |
