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


def main(path):
    wb = openpyxl.load_workbook(path, read_only=True)
    rows = list(wb["Accion x OT"].iter_rows(values_only=True))
    h = {name: i for i, name in enumerate(rows[0])}
    tareas = {}
    for r in rows[1:]:
        txt, res, cod, ott = r[h["Accion_Texto"]], r[h["Resultado"]], r[h["Codigo_OT"]], r[h["OT_Texto"]]
        if not txt or not ott or res not in ("REALIZADA", "NO REALIZADA", "N (tercer estado)"):
            continue
        ott, txt = clean(ott), clean(txt)
        t = tareas.setdefault(ott, {"cod": str(cod), "tipo": ott, "R": [], "N": []})
        lst = t["R"] if res == "REALIZADA" else t["N"]
        if txt not in lst:
            lst.append(txt)
    out = []
    for t in tareas.values():
        titulo = t["tipo"] if re.match(r"^(OT|OC |OR |49I)", t["tipo"]) else f'{t["cod"]} {t["tipo"]}'
        out.append({"cod": t["cod"], "titulo": titulo, "realizado": sorted(t["R"]), "noRealizado": sorted(t["N"])})

    def key(x):
        m = re.match(r"OT(\d+)", x["titulo"])
        return (0, int(m.group(1)), x["titulo"]) if m else (1, 0, x["titulo"])

    out.sort(key=key)
    rr = list(wb["Codigos Rechazo"].iter_rows(values_only=True))
    hr = {name: i for i, name in enumerate(rr[0])}
    rechazos = [{"codigo": str(r[hr["Codigo_Rechazo"]]), "texto": clean(r[hr["Texto_Referencia"]])}
                for r in rr[1:] if r[hr["Codigo_Rechazo"]]]
    data = {"tareas": out, "rechazos": rechazos, "artefactos": ARTEFACTOS, "ubicaciones": UBICACIONES}
    dest = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data.js")
    with open(dest, "w", encoding="utf-8") as f:
        f.write("// Generado desde Naturgy_Acciones_Cierre_y_Codigos_Rechazo.xlsx\nwindow.EXG_DATA = "
                + json.dumps(data, ensure_ascii=False) + ";\n")
    print(f"{len(out)} tareas, {len(rechazos)} rechazos -> data.js")


if __name__ == "__main__":
    main(sys.argv[1])
