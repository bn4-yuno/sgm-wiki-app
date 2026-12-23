#!/usr/bin/env python3
"""
Renombrado seguro y re-vinculación para sets-pendientes y variantes sin nombre.
Uso:
  python3 scripts/aplicar_nombres_sets.py ruta/a/mapeo.csv [--dry-run]
  python3 scripts/aplicar_nombres_sets.py ruta/a/mapeo.json [--dry-run]

Columnas / claves esperadas:
  codigo_o_archivo, personaje, variante, rol, estado
  - codigo_o_archivo: ej. "SET-PEND-01", "01", "VAR-036", o nombre de archivo exacto
  - personaje: ej. "Beowulf" (o "Pendiente")
  - variante: ej. "Beast King" (o "Pendiente")
  - rol: una de las 5 categorías ("Ofensiva", "Defensiva", "Soporte", "Rift / PvP", "Utilidades")
  - estado: "confirmado" | "asignado" | "pendiente"
"""
import argparse
import csv
import json
import os
import re
import shutil
import unicodedata
from pathlib import Path

DATA_PATH = Path("www/data/sgm-data.json")
WWW_DIR = Path("www")
SETS_DIR = WWW_DIR / "assets/img/sets"
PEND_DIR = WWW_DIR / "assets/img/sets-pendientes"
VAR_DIR = WWW_DIR / "assets/img/variantes"

ROLES_VALIDOS = {"Ofensiva", "Defensiva", "Soporte", "Rift / PvP", "Utilidades", "Pendiente"}


def slugify(texto: str) -> str:
    norm = unicodedata.normalize("NFKD", str(texto or "").strip())
    ascii_txt = norm.encode("ascii", "ignore").decode("ascii").lower()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_txt).strip("-")
    return slug or "pendiente"


def cargar_mapeo(ruta: Path) -> list[dict]:
    if ruta.suffix.lower() == ".json":
        raw = json.loads(ruta.read_text(encoding="utf-8"))
        if not isinstance(raw, list):
            raise ValueError("El JSON de mapeo debe ser una lista de objetos.")
        return raw
    with ruta.open("r", encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def validar_rutas(db: dict) -> list[str]:
    rotas = []
    for key_path in (db["meta"].get("logo"), db["meta"].get("tierlistRef")):
        if key_path and key_path != "Pendiente":
            if not (WWW_DIR / key_path.lstrip("./")).exists():
                rotas.append(key_path)
    for c in db["characters"]:
        p = c.get("avatar", "")
        if p and p != "Pendiente" and not (WWW_DIR / p.lstrip("./")).exists():
            rotas.append(p)
    for v in db["variantes"]:
        p = v.get("imagen", "")
        if p and p != "Pendiente" and not (WWW_DIR / p.lstrip("./")).exists():
            rotas.append(p)
    for s in db["sets"]:
        p = s.get("img", "")
        if p and p != "Pendiente" and not (WWW_DIR / p.lstrip("./")).exists():
            rotas.append(p)
    for sp in db.get("catalogo_sets_pendientes", []):
        p = sp.get("archivo", "")
        if p and p != "Pendiente" and not (WWW_DIR / p.lstrip("./")).exists():
            rotas.append(p)
    return rotas


def main():
    parser = argparse.ArgumentParser(description="Renombra sets/variantes pendientes y actualiza sgm-data.json")
    parser.add_argument("mapeo", type=Path, help="Archivo .csv o .json con el mapeo")
    parser.add_argument("--dry-run", action="store_true", help="Muestra cambios sin escribir archivos")
    args = parser.parse_args()

    if not args.mapeo.exists():
        raise SystemExit(f"No se encontró el archivo de mapeo: {args.mapeo}")
    if not DATA_PATH.exists():
        raise SystemExit(f"No se encontró {DATA_PATH}")

    filas = cargar_mapeo(args.mapeo)
    db = json.loads(DATA_PATH.read_text(encoding="utf-8"))

    char_by_slug = {slugify(c["nombre"]): c for c in db["characters"]}
    char_by_slug["black-dahlia"] = next((c for c in db["characters"] if c["id"] == "dahlia"), None)

    pend_by_id = {p["id"].upper(): p for p in db.get("catalogo_sets_pendientes", [])}
    pend_by_file = {p["nombre_archivo"]: p for p in db.get("catalogo_sets_pendientes", [])}
    var_by_id = {v["variante_id"].upper(): v for v in db["variantes"]}
    var_by_file = {v["archivo"]: v for v in db["variantes"]}

    renombrados = 0
    for idx, row in enumerate(filas, 1):
        ref = str(row.get("codigo_o_archivo", "")).strip()
        if not ref:
            continue
        if ref.isdigit():
            ref_norm = f"SET-PEND-{int(ref):02d}"
        else:
            ref_norm = ref.upper()

        personaje = str(row.get("personaje", "Pendiente")).strip() or "Pendiente"
        variante = str(row.get("variante", "Pendiente")).strip() or "Pendiente"
        rol = str(row.get("rol", "Pendiente")).strip() or "Pendiente"
        if rol not in ROLES_VALIDOS:
            rol = "Pendiente"
        estado = str(row.get("estado", "pendiente")).strip().lower()

        p_slug = slugify(personaje)
        v_slug = slugify(variante)

        # Caso 1: SET-PEND-XX
        pend_obj = pend_by_id.get(ref_norm) or pend_by_file.get(ref)
        if pend_obj:
            src = WWW_DIR / pend_obj["archivo"].lstrip("./")
            ext = src.suffix.lower() or ".jpg"
            es_confirmado = estado in ("confirmado", "asignado") and p_slug != "pendiente"

            if es_confirmado:
                num_short = pend_obj["id"].split("-")[-1]
                nuevo_nombre = f"{p_slug}_{v_slug}_set-{num_short}{ext}"
                dst = SETS_DIR / nuevo_nombre
                rel_nueva = f"./assets/img/sets/{nuevo_nombre}"
            else:
                num_short = pend_obj["id"].split("-")[-1]
                nuevo_nombre = f"pendiente_sin-nombre_{num_short}{ext}"
                dst = PEND_DIR / nuevo_nombre
                rel_nueva = f"./assets/img/sets-pendientes/{nuevo_nombre}"

            if src.exists() and src != dst:
                print(f"[SET] {src.name} -> {rel_nueva}")
                if not args.dry_run:
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    shutil.move(str(src), str(dst))
                renombrados += 1

            pend_obj["archivo"] = rel_nueva
            pend_obj["nombre_archivo"] = nuevo_nombre
            pend_obj["personaje_probable"] = personaje
            pend_obj["estado"] = "asignado" if es_confirmado else "pendiente_revision"

            # Vincular a la variante si coincide por nombre
            if es_confirmado:
                char_obj = char_by_slug.get(p_slug)
                cid = char_obj["id"] if char_obj else p_slug
                set_id = f"set-{pend_obj['id'].lower()}"

                # Actualizar o crear entrada en db['sets']
                existing_set = next((s for s in db["sets"] if s["id"] == set_id), None)
                set_entry = {
                    "id": set_id,
                    "characterId": cid,
                    "character": personaje,
                    "img": rel_nueva,
                    "cType": "set-unico" if v_slug != "pendiente" else "set-general",
                    "tag": rol,
                    "title": f"Set · {variante}" if v_slug != "pendiente" else f"Set · {personaje}",
                    "sub": f"{personaje} ({rol})",
                    "desc": f"Set vinculado desde {pend_obj['id']}.",
                    "atqNote": False,
                    "elements": ["Todos"],
                    "rarities": ["Todas"],
                    "variants": [variante],
                    "modes": [rol],
                    "stats": [],
                    "moves": [],
                    "estado": "Confirmado"
                }
                if existing_set:
                    existing_set.update(set_entry)
                else:
                    db["sets"].append(set_entry)

                # Vincular a variantes coincidentes
                for v in db["variantes"]:
                    if slugify(v["nombre"]) == v_slug or (v_slug == "pendiente" and slugify(v["personaje"]) == p_slug):
                        if set_id not in v["sets_asignados"]["confirmados"]:
                            v["sets_asignados"]["confirmados"].append(set_id)
                        v["set_fuente"] = f"{set_entry['title']} ({set_id})"
                        v["sets_asignados"]["notas"] = f"Estadísticas alimentadas por {set_entry['title']}."
                        if pend_obj["id"] in v["sets_asignados"]["pendientes"]:
                            v["sets_asignados"]["pendientes"].remove(pend_obj["id"])
            continue

        # Caso 2: Variante sin nombre (VAR-XXX)
        var_obj = var_by_id.get(ref_norm) or var_by_file.get(ref)
        if var_obj:
            src = WWW_DIR / var_obj["imagen"].lstrip("./")
            ext = src.suffix.lower() or ".jpg"
            es_confirmado = estado in ("confirmado", "asignado") and p_slug != "pendiente"
            if es_confirmado:
                nuevo_nombre = f"{p_slug}_{v_slug}_{var_obj['variante_id'].lower()}{ext}"
            else:
                nuevo_nombre = f"pendiente_sin-nombre_{var_obj['variante_id'].lower()}{ext}"
            dst = VAR_DIR / nuevo_nombre
            rel_nueva = f"./assets/img/variantes/{nuevo_nombre}"

            if src.exists() and src != dst:
                print(f"[VAR] {src.name} -> {rel_nueva}")
                if not args.dry_run:
                    shutil.move(str(src), str(dst))
                renombrados += 1

            var_obj["imagen"] = rel_nueva
            var_obj["archivo"] = nuevo_nombre
            if es_confirmado:
                char_obj = char_by_slug.get(p_slug)
                var_obj["characterId"] = char_obj["id"] if char_obj else p_slug
                var_obj["personaje"] = personaje
                var_obj["nombre"] = variante
                var_obj["categoria_uso"] = rol
                var_obj["uso"] = rol
                var_obj["estado"] = "Confirmado"
                var_obj["fracturada"] = False
                var_obj["motivoPendiente"] = ""

    if not args.dry_run:
        DATA_PATH.write_text(json.dumps(db, ensure_ascii=False, indent=2), encoding="utf-8")
        rotas = validar_rutas(db)
        print(f"Renombrados: {renombrados} | Rutas rotas: {len(rotas)}")
        if rotas:
            for r in rotas[:10]:
                print("  ROTA:", r)
            raise SystemExit(1)
    else:
        print(f"[DRY-RUN] Renombrados simulados: {renombrados} | Sin cambios en disco.")


if __name__ == "__main__":
    main()
