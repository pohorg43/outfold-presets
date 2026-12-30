# outfold-presets

Curated, **100% declarative JSON** preset & custom CLI/MCP filter catalog for [`outfold`](https://github.com/pohorg43/outfold).

> No executable scripts, no JS/Lua, no `exec`, no server backend required. Every preset is checked by CI for schema validity, ReDoS safety, prompt-injection/hidden Unicode, 2-pass idempotency, and `cl100k_base` non-expansion.

## Using presets

```sh
outfold preset sync                    # refresh local catalog index (offline afterwards)
outfold preset search [query]          # search cached catalog
outfold preset eval <id>               # preview exact cl100k_base impact on local raw cache
outfold preset add <id> --dry-run      # preview diff before installing
outfold preset add <id>                # download, verify SHA-256 + tests, and enable
outfold preset update                  # check & apply updates
```

## Contributing a preset

1. Generate a template:
   ```sh
   outfold preset new my-tool presets/cli/my-tool.json
   ```
2. Edit the profile and declarative `filters[]` (`stripAnsi`, `matchOutput`, `drop`, `keep`, `replace`, `dedup`, `jsonDrop`, `jsonPick`, `blockGroup`, `headTail`, `onEmpty`) and add at least one inline test per filter in `tests[]`.
3. Verify locally:
   ```sh
   outfold preset verify presets/cli/my-tool.json
   ```
4. Open a Pull Request. CI automatically validates your preset against `pohorg43/outfold` and rebuilds `index.json` on merge.

## Security rules

- Presets are strictly declarative JSON (`<= 64 KB`, `<= 16` filters/preset, `<= 16` steps/filter, `<= 32` regex/filter).
- `privacy`, `rawCache`, `integrations`, `debugLog`, and `windowsShell` fields are forbidden.
- Nested quantifiers, backreferences, and multiple unbounded wildcards are rejected.
- Hidden Unicode and prompt-injection strings (NFKC-normalized) fail CI.

---

## RU (кратко)

Курируемый каталог **100% декларативных JSON-пресетов и фильтров** для [`outfold`](https://github.com/pohorg43/outfold). Без скриптов и серверов: обновление индекса — только по `outfold preset sync`, дальше поиск и `doctor` работают оффлайн. Каждый PR проверяется CI на схему, ReDoS, prompt-injection, скрытый Unicode, 2-прогонную идемпотентность и отсутствие раздувания `cl100k_base` токенов.
