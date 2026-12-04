# 05: Selections and options

**Shows:** `ExponentialLoaderOptions` (`classes`, `depth`, `language`, `selection`), what a selection may hold,
and content without a location.

```bash
npm run build && npm run examples -- 05
```

| Selection | |
|---|---|
| fields, aliases, arguments, inline fragments (`... on ng_article { title }`) | fine |
| unbalanced braces (`name }`) | `TypeError` when the loader is made |
| a `#` comment or a `"""` block string | `TypeError` when the loader is made |
| `$` characters | kept as written |

The selection is pasted into the loader's query. Write it in your code; never build it from input you do not
control. `id`, `remoteId`, `modified` and `location { id }` are always read: do not repeat them.

A node whose `location` is `null` is left out with a warning (`content <id> has no location, left out`).
