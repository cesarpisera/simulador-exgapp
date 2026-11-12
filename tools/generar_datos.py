"""Genera data.js a partir del Excel de acciones de cierre y códigos de rechazo.

Uso: python3 tools/generar_datos.py Naturgy_Acciones_Cierre_y_Codigos_Rechazo.xlsx
"""
import json
import os
import re
import sys

import openpyxl

ARTEFACTOS = ["Cocina", "Cocina industrial", "Anafe", "Horno", "Termotanque", "Termotanque AR", "Calefon", "Calefon TB",
              "CALDERA", "CALDERA TB", "CALDERA MURAL", "CALDERA DUAL", "Toma Taponada", "ESTUFA", "Estufa TB",
              "Pantalla Infrarrojo", "Bano Maria", "CAFETERA", "CALDERA CLIMATIZADOR", "CALDERA PISCINA", "CALEFACTOR",
              "CALEFACTOR TB", "CALEFACTOR TN", "CALOVENTOR", "CLIMATIZADOR DE PISCINA", "Calefactor Sin Salida",
              "Equipo generador", "Forzadores de Aire Caliente", "Freidora", "GENERADOR DE AIRE", "Hogar - Lenio",
              "Horno convector", "Horno pizzero", "Horno rotativo", "Horno spiedo", "Parrigas", "Pastera", "Plancha",
              "QUEMADOR", "SECADOR", "TUBO RADIANTE", "Tee futura", "Tostadora", "OTROS"]
UBICACIONES = ["COCINA", "QUINCHO", "PATIO-TERRAZA", "DORMITORIO", "BAÑO", "LIVING", "SOTANO", "LAVADERO", "BALCON",
               "LIVING-COMERDOR", "PASO DORMITORIO", "SALA", "GABINETE EXTERIOR", "OTROS", "COCINA-COMEDOR", "VESTUARIO",
               "OFICINA", "SALON-LOCAL", "ALTILLO", "DECLARADO POR CLIENTE", "EXTERIOR", "MONOAMBIENTE", "PLAY ROOM",
               "DESDE LA CALLE"]


def clean(s):
    return " ".join(str(s).split())


RESULTADOS_VALIDOS = ("REALIZADA", "NO REALIZADA")


def es_realizada(res):
    return res == "REALIZADA"


def es_valida(res):
    # "N (tercer estado...)" se muestra junto a NO REALIZADO.
    return res in RESULTADOS_VALIDOS or str(res).startswith("N (tercer estado")


def orden_codigo(cod):
    # Primero los códigos de 3 dígitos (001, 002...), después los numéricos (26, 36LAB...), al final el resto.
    if re.fullmatch(r"\d{3}", cod):
        return (0, int(cod), "")
    m = re.match(r"(?:OT)?(\d+)(.*)", cod)
    return (1, int(m.group(1)), m.group(2)) if m else (2, 0, cod)


def main(path):
    wb = openpyxl.load_workbook(path, read_only=True)
    rows = list(wb["Accion x OT"].iter_rows(values_only=True))
    h = {name: i for i, name in enumerate(rows[0])}
    # Codigo_OT -> {OT_Texto (o None) -> {"R": [...], "N": [...]}}
    codigos = {}
    for r in rows[1:]:
        txt, res, cod, ott = r[h["Accion_Texto"]], r[h["Resultado"]], r[h["Codigo_OT"]], r[h["OT_Texto"]]
        if not txt or not cod or not es_valida(res):
            continue
        cod, txt = clean(cod), clean(txt)
        ott = clean(ott) if ott else None
        t = codigos.setdefault(cod, {}).setdefault(ott, {"R": [], "N": []})
        lst = t["R"] if es_realizada(res) else t["N"]
        if txt not in lst:
            lst.append(txt)

    tareas = []
    for cod in sorted(codigos, key=orden_codigo):
        variantes = codigos[cod]
        sin_texto = variantes.pop(None, {"R": [], "N": []})
        if not variantes:  # el código solo aparece sin OT_Texto
            variantes = {cod: sin_texto}
            sin_texto = {"R": [], "N": []}
        textos = []
        for ott in sorted(variantes):
            v = variantes[ott]
            # Las acciones cargadas sin OT_Texto valen para todas las variantes del código.
            textos.append({
                "texto": ott,
                "realizado": sorted(set(v["R"]) | set(sin_texto["R"])),
                "noRealizado": sorted(set(v["N"]) | set(sin_texto["N"])),
            })
        tareas.append({"cod": cod, "textos": textos})

    dest = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data.js")
    if "Codigos Rechazo" in wb.sheetnames:
        rr = list(wb["Codigos Rechazo"].iter_rows(values_only=True))
        hr = {name: i for i, name in enumerate(rr[0])}
        rechazos = [{"codigo": str(r[hr["Codigo_Rechazo"]]), "texto": clean(r[hr["Texto_Referencia"]])}
                    for r in rr[1:] if r[hr["Codigo_Rechazo"]]]
    else:  # planilla sin la hoja de rechazos: se mantienen los actuales
        with open(dest, encoding="utf-8") as f:
            actual = f.read()
        rechazos = json.loads(actual[actual.index("{"):actual.rindex("}") + 1])["rechazos"]

    data = {"tareas": tareas, "rechazos": rechazos, "artefactos": ARTEFACTOS, "ubicaciones": UBICACIONES}
    with open(dest, "w", encoding="utf-8") as f:
        f.write("// Generado desde Naturgy_Acciones_Cierre_y_Codigos_Rechazo.xlsx\nwindow.EXG_DATA = "
                + json.dumps(data, ensure_ascii=False) + ";\n")
    n = sum(len(t["textos"]) for t in tareas)
    print(f"{len(tareas)} codigos de OT, {n} tareas, {len(rechazos)} rechazos -> data.js")


if __name__ == "__main__":
    main(sys.argv[1])
