# -*- coding: utf-8 -*-
"""Генерує lib/redirects.ts із tools/redirects-draft.csv.

Беремо тільки рядки, де є куди вести (колонка «нова адреса» заповнена).
Рядки без нової адреси сюди не потрапляють — сторінки без відповідника
на новому сайті віддають 404 (так і має бути для видаленого контенту).
З'явився відповідник → дописати адресу в CSV і перезапустити скрипт.

Запуск з кореня проєкту:  python tools/gen_redirects.py
"""
import csv
import io
import os
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "tools", "redirects-draft.csv")
OUT = os.path.join(ROOT, "lib", "redirects.ts")

rows = list(csv.DictReader(io.open(SRC, encoding="utf-8"), delimiter=";"))

entries, query_entries, skipped, seen = [], [], [], set()
for r in rows:
    old = (r["стара адреса"] or "").strip()
    new = (r["нова адреса"] or "").strip()
    if not old or not new:
        skipped.append((old or "(порожньо)", r["заголовок"][:60]))
        continue
    if old in seen:
        continue
    seen.add(old)

    parsed = urlparse(old)
    note = f"{r['заголовок'][:70]} [{r['впевненість']}]"
    if parsed.query:
        # OpenCart-адреси виду /index.php?route=product/product&product_id=56.
        # Їх веде proxy.ts, а не next.config: redirects() з next.config переносить
        # query в нову адресу (/about?route=information%2Finformation&information_id=6),
        # і Google отримує зайвий варіант сторінки замість чистої адреси.
        qs = parse_qs(parsed.query)
        query = {k: v[0] for k, v in qs.items()}
        query_entries.append((parsed.path, new, query, note))
    else:
        entries.append((old, new, note))

entries.sort(key=lambda e: e[0])
query_entries.sort(key=lambda e: (e[0], sorted(e[2].items())))


def ts_query(query):
    inner = ", ".join(f"{k}: '{v}'" for k, v in query.items())
    return f"{{ {inner} }}"


total = len(entries) + len(query_entries)
lines = [
    "// ⚠️ ЗГЕНЕРОВАНО. Не правити руками — джерело tools/redirects-draft.csv,",
    "// генератор tools/gen_redirects.py. Правки в CSV → перезапустити скрипт.",
    "//",
    "// Карта 301/308 зі старого OpenCart на новий сайт.",
    "// legacyRedirects — звичайні шляхи, їх веде next.config (redirects()).",
    "// legacyQueryRedirects — адреси /index.php?…, їх веде proxy.ts на чисту",
    "// адресу без старого query.",
    "//",
    f"// Сторінок старого сайту: {len(rows)}. Тут: {total}.",
    f"// Без адреси призначення: {len(skipped)} (сторінки без відповідника — 404).",
    "",
    "import type { NextConfig } from 'next';",
    "",
    "type Redirect = Awaited<ReturnType<NonNullable<NextConfig['redirects']>>>[number];",
    "",
    "export type QueryRedirect = {",
    "  path: string;",
    "  query: Record<string, string>;",
    "  destination: string;",
    "};",
    "",
    "export const legacyRedirects: Redirect[] = [",
]
for source, dest, note in entries:
    lines.append(f"  // {note}")
    lines.append(
        f"  {{ source: '{source}', destination: '{dest}', permanent: true }},"
    )
lines += ["];", "", "export const legacyQueryRedirects: QueryRedirect[] = ["]
for path, dest, query, note in query_entries:
    lines.append(f"  // {note}")
    lines.append(
        f"  {{ path: '{path}', query: {ts_query(query)}, destination: '{dest}' }},"
    )
lines += ["];", ""]

io.open(OUT, "w", encoding="utf-8", newline="\n").write("\n".join(lines))
print(
    f"lib/redirects.ts: {len(entries)} шляхів + {len(query_entries)} index.php, "
    f"пропущено {len(skipped)}"
)
for s, t in skipped[:3]:
    print(f"  пропущено: {s} — {t}")
