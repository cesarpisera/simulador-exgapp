"""Genera data.js a partir del Excel de acciones y rechazos por contrato.

Uso: python3 tools/generar_datos.py ruta/al/Acciones_y_rechazos_por_contrato.xlsx

Las tareas que el Excel no trae están en tools/tareas_fuera_del_excel.json, agrupadas por contrato.
"""
import json
import os
import re
import sys

import openpyxl

ARTEFACTOS = ["Cocina", "Cocina industrial", "Anafe", "Horno", "Termotanque", "Termotanque AR", "Calefon", "Calefon TB",
              "CALDERA", "CALDERA TB", "CALDERA MURAL", "CALDERA DUAL", "Toma Taponada", "ESTUFA", "Estufa TB",
              "Pantalla Infrarrojo", "Baño Maria", "CAFETERA", "CALDERA CLIMATIZADOR", "CALDERA PISCINA", "CALEFACTOR",
              "CALEFACTOR TB", "CALEFACTOR TN", "CALOVENTOR", "CLIMATIZADOR DE PISCINA", "Calefactor Sin Salida",
              "Equipo generador", "Forzadores de Aire Caliente", "Freidora", "GENERADOR DE AIRE", "Hogar - Leño",
              "Horno convector", "Horno pizzero", "Horno rotativo", "Horno spiedo", "Parrillas", "Pastera", "Plancha",
              "QUEMADOR", "SECADOR", "TUBO RADIANTE", "Tee futura", "Tostadora", "OTROS"]
UBICACIONES = ["COCINA", "QUINCHO", "PATIO-TERRAZA", "DORMITORIO", "BAÑO", "LIVING", "SOTANO", "LAVADERO", "BALCON",
               "LIVING-COMEDOR", "PASO DORMITORIO", "SALA", "GABINETE EXTERIOR", "OTROS", "COCINA-COMEDOR", "VESTUARIO",
               "OFICINA", "SALON-LOCAL", "ALTILLO", "DECLARADO POR CLIENTE", "EXTERIOR", "MONOAMBIENTE", "PLAY ROOM",
               "DESDE LA CALLE"]

# Códigos de OT que no se cargan en el simulador: administrativos y sin nombre descriptivo.
CODIGOS_EXCLUIDOS = {"HS", "POR", "AJ", "DEZ", "REG", "38", "41R", "AUD", "OG"}
# Tareas (contrato, código) que se omiten en ese contrato. Contrato = código, o nombre para las tareas
# de tareas_fuera_del_excel.json. OCG del 002 no tiene descripción; el resto lo marcó Cesar el 2026-12-29.
TAREAS_EXCLUIDAS = {
    ("001", "36REJ"), ("001", "36X10"), ("001", "40E"), ("001", "40U"), ("001", "41M"), ("001", "41TAC"),
    ("001", "41U"), ("001", "42R"), ("001", "45CAM"), ("001", "45MED"), ("001", "47MAN"), ("001", "49I"),
    ("001", "49U"), ("001", "CAUG"), ("001", "CAUIA"), ("001", "CAUIB"), ("001", "CAUIM"), ("001", "ESP"),
    ("001", "OCG"),
    ("002", "GD"), ("002", "OCG"), ("002", "OCI"), ("002", "OCLLA"), ("002", "OCPOL"), ("002", "OCREJ"),
    ("002", "OCREV"), ("002", "ORC"), ("002", "ORI"), ("002", "ORLLA"), ("002", "ORPOL"), ("002", "ORREJ"),
    ("002", "ORREV"),
    ("ATURGENCIA", "002"), ("ATURGENCIA", "003"), ("ATURGENCIA", "004"), ("ATURGENCIA", "005"),
    ("ATURGENCIA", "006"), ("ATURGENCIA", "007"), ("ATURGENCIA", "008"), ("ATURGENCIA", "009"),
    ("ATURGENCIA", "010"), ("ATURGENCIA", "011"), ("ATURGENCIA", "012"), ("ATURGENCIA", "013"),
    ("ATURGENCIA", "014"), ("ATURGENCIA", "015"), ("ATURGENCIA", "016"), ("ATURGENCIA", "017"),
    ("ATURGENCIA", "018"), ("ATURGENCIA", "019"), ("ATURGENCIA", "020"), ("ATURGENCIA", "021"),
    ("ATURGENCIA", "022"), ("ATURGENCIA", "023"), ("ATURGENCIA", "024"), ("ATURGENCIA", "025"),
    ("ATURGENCIA", "026"), ("ATURGENCIA", "027"), ("ATURGENCIA", "028"), ("ATURGENCIA", "029"),
}
# Acciones anuladas que no se ofrecen al cerrar una tarea.
ACCIONES_EXCLUIDAS = {"Anulado", "Abono en centro de gas (anulados)"}
# Resultado del Excel -> lista del simulador. Los demás (Anulada, No visitada) se omiten.
LISTAS = {"Realizada": "realizado", "No realizada": "noRealizado", "Notificación / otro": "noRealizado"}
# Si es True, se omiten las tareas que no tienen acciones tanto en REALIZADO como en NO REALIZADO.
SOLO_TAREAS_COMPLETAS = True

AQUI = os.path.dirname(os.path.abspath(__file__))


def clean(s):
    return " ".join(str(s).split())


def orden_codigo(cod):
    # Primero los códigos de 3 dígitos (001, 002...), después los numéricos (26, 36LAB...), al final el resto.
    if re.fullmatch(r"\d{3}", cod):
        return (0, int(cod), "")
    m = re.match(r"(?:OT)?(\d+)(.*)", cod)
    return (1, int(m.group(1)), m.group(2)) if m else (2, 0, cod)


def leer_hoja(wb, nombre, columna):
    """Filas de la hoja como diccionarios; el encabezado es la primera fila que contiene `columna`."""
    filas = wb[nombre].iter_rows(values_only=True)
    encabezado = next((f for f in filas if columna in f), None)
    if encabezado is None:
        sys.exit(f"La hoja {nombre} no tiene la columna {columna}")
    return [dict(zip(encabezado, f)) for f in filas if any(v is not None for v in f)]


def leer_tareas(wb):
    contratos, tareas = {}, {}
    for r in leer_hoja(wb, "Detalle", "Código tarea"):
        lista = LISTAS.get(r["Resultado"])
        cod, accion = clean(r["Código tarea"]), clean(r["Acción"])
        if not lista or cod in CODIGOS_EXCLUIDOS or accion in ACCIONES_EXCLUIDAS:
            continue
        contrato = clean(r["Contrato"])
        if (contrato, cod) in TAREAS_EXCLUIDAS:
            continue
        contratos[contrato] = clean(r["Nombre contrato"])
        t = tareas.setdefault((contrato, cod, clean(r["Tarea"])), {"realizado": [], "noRealizado": []})
        a = {"codigo": clean(r["Código acción"]), "texto": accion}
        if a not in t[lista]:
            t[lista].append(a)
    return contratos, tareas


def main(path):
    wb = openpyxl.load_workbook(path, read_only=True)
    nombres, tareas = leer_tareas(wb)
    contratos = [{"codigo": c, "nombre": nombres[c]} for c in sorted(nombres)]
    filas = [(c, cod, texto, listas) for (c, cod, texto), listas in tareas.items()]

    with open(os.path.join(AQUI, "tareas_fuera_del_excel.json"), encoding="utf-8") as f:
        extra = json.load(f)
    for nombre, lista in extra.items():
        contratos.append({"codigo": "", "nombre": nombre})
        for t in lista:
            filas.append((nombre, t["cod"], t["texto"],
                          {k: [{"codigo": "", "texto": a} for a in t[k]] for k in ("realizado", "noRealizado")}))

    filas = [f for f in filas if (f[0], f[1]) not in TAREAS_EXCLUIDAS]
    if SOLO_TAREAS_COMPLETAS:
        filas = [f for f in filas if f[3]["realizado"] and f[3]["noRealizado"]]
    grupos = []
    for i, c in enumerate(contratos):
        propias = [f for f in filas if f[0] == (c["codigo"] or c["nombre"])]
        for cod in sorted({f[1] for f in propias}, key=orden_codigo):
            textos = [{"texto": texto, **{k: sorted(v, key=lambda a: (a["texto"].casefold(), a["codigo"]))
                                          for k, v in listas.items()}}
                      for _, x, texto, listas in sorted(propias, key=lambda f: f[2]) if x == cod]
            grupos.append({"contrato": i, "cod": cod, "textos": textos})

    rechazos = [{"codigo": clean(r["Código"]), "texto": clean(r["Motivo"]), "categoria": clean(r["Categoría"])}
                for r in leer_hoja(wb, "Rechazos", "Código")]
    rechazos.sort(key=lambda r: (r["categoria"], int(r["codigo"])))

    data = {"contratos": contratos, "tareas": grupos, "rechazos": rechazos,
            "artefactos": ARTEFACTOS, "ubicaciones": UBICACIONES}
    with open(os.path.join(AQUI, "..", "data.js"), "w", encoding="utf-8") as f:
        f.write("// Generado con tools/generar_datos.py\nwindow.EXG_DATA = "
                + json.dumps(data, ensure_ascii=False) + ";\n")
    for i, c in enumerate(contratos):
        print(c["codigo"] or "-", c["nombre"], sum(len(g["textos"]) for g in grupos if g["contrato"] == i))
    print(f"{len(filas)} tareas, {len(rechazos)} rechazos -> data.js")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
