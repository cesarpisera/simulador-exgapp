# Simulador ExgAPP

Simulador web de la app móvil ExgAPP para practicar el cierre de tareas.

**Probar:** https://cesarpisera.github.io/simulador-exgapp/

## Qué incluye

- **Tareas**: agrupadas por `Codigo_OT`; dentro de cada código, una tarea ficticia por cada `OT_Texto` (sin datos de clientes). Filtro Todas / Pendientes / Enviadas y búsqueda por código o texto.
- **Detalle de tarea** con guardar, enviar, "Validar 1022 virtual" y tres pestañas:
  - **ARTEFACTOS**: Artefacto y Ubicación (selector "Select Item" con búsqueda), Número de Precinto, Calorías, Cantidad y AGREGAR.
  - **RECHAZOS**: desplegable con todos los códigos de rechazo y su texto.
  - **ACCIONES**: switch *Realizado* que cambia la lista de acciones entre REALIZADA y NO REALIZADA según el tipo de tarea, AGREGAR y Observaciones.
- Lo cargado se guarda en el navegador (localStorage). El menú ⋮ permite reiniciar.

## Datos

`data.js` se genera desde `Naturgy_Acciones_Cierre_y_Codigos_Rechazo.xlsx`:

- Hoja **Accion x OT**: `Accion_Texto` (acción), `Resultado` (REALIZADA / NO REALIZADA) y `OT_Texto` (tipo de tarea). Las acciones con resultado "N (tercer estado)" se muestran junto a las de NO REALIZADO.
- Hoja **Codigos Rechazo**: `Codigo_Rechazo` y `Texto_Referencia`. Si la planilla no trae esta hoja, se conservan los rechazos actuales.
- Las acciones de un `Codigo_OT` que vienen sin `OT_Texto` se suman a todas las tareas de ese código. Se ignoran los resultados ANULADA, "(sin dato)" y "(sin catalogo M005)".
- No se cargan los códigos administrativos o sin nombre (`CODIGOS_EXCLUIDOS`) ni las acciones anuladas (`ACCIONES_EXCLUIDAS`); ambas listas se editan en `tools/generar_datos.py`.
- Se omiten las tareas que no tienen acciones en las dos listas, REALIZADO y NO REALIZADO (`SOLO_TAREAS_COMPLETAS`).
- Las erratas y las variantes de una misma acción se unifican con la lista `CORRECCIONES` del mismo archivo.

Para regenerarlo con un Excel nuevo: `python3 tools/generar_datos.py ruta/al/archivo.xlsx` (requiere `openpyxl`).

## Correr localmente

Abrir `index.html` en el navegador. No necesita servidor ni instalación.
