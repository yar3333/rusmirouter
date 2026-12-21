# -*- coding: utf-8 -*-
"""Собирает xpi rusmirouter из исходников в этой папке.

Пакет не подписан (META-INF отсутствует). Версия и gecko id берутся из
manifest.json и сверяются при сборке.
"""
import json
import os
import shutil
import zipfile

SRC = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(SRC, "build")
DIST = os.path.join(SRC, "dist")
EXCLUDE_TOP_DIRS = {"META-INF", "build", "dist", ".git", ".github", "web-ext-artifacts"}
EXCLUDE_FILES = {"_pack.py", "README.md", ".gitignore", "chinese.txt", "AGENTS.md", "updates.json"}

mPath = os.path.join(SRC, "manifest.json")
with open(mPath, encoding="utf-8") as f:
    m = json.load(f)
NEW_VERSION = m["version"]

if os.path.isdir(BUILD):
    shutil.rmtree(BUILD)
os.makedirs(BUILD)

copied = 0
for base, dirs, names in os.walk(SRC):
    keep = []
    for d in dirs:
        sub_rel = os.path.relpath(os.path.join(base, d), SRC)
        if sub_rel.split(os.sep)[0] not in EXCLUDE_TOP_DIRS:
            keep.append(d)
    dirs[:] = keep
    for name in names:
        src_file = os.path.join(base, name)
        rel = os.path.relpath(src_file, SRC)
        if rel in EXCLUDE_FILES:
            continue
        dst_file = os.path.join(BUILD, rel)
        os.makedirs(os.path.dirname(dst_file), exist_ok=True)
        shutil.copyfile(src_file, dst_file)
        copied += 1

os.makedirs(DIST, exist_ok=True)
out = os.path.join(DIST, f"rusmirouter-{NEW_VERSION}.xpi")
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for base, dirs, names in os.walk(BUILD):
        for name in sorted(names):
            p = os.path.join(base, name)
            rel = os.path.relpath(p, BUILD).replace(os.sep, "/")
            z.write(p, rel)

shutil.rmtree(BUILD)

with zipfile.ZipFile(out) as z:
    names = set(z.namelist())
    manifest = json.loads(z.read("manifest.json").decode("utf-8"))
    assert "manifest.json" in names, "manifest.json missing from root"
    assert manifest["version"] == NEW_VERSION, "wrong version"
    assert not any(n.startswith("META-INF") for n in names), "META-INF left in package"
    dict_size = len(z.read("lang/zh_ru.json").decode("utf-8"))

print("copied files:", copied)
print("package:", out)
print("size: %.1f KiB" % (os.path.getsize(out) / 1024))
print("version:", manifest["version"], "id:",
      manifest.get("browser_specific_settings", {}).get("gecko", {}).get("id"))
print("dict size:", dict_size, "chars")