# Simulador ExgAPP

Simulador web de la app móvil ExgAPP para practicar el cierre de tareas.

**Probar:** https://cesarpisera.github.io/simulador-exgapp/

## Qué incluye

- **Tareas**: una tarea ficticia por cada tipo de OT del Excel (solo código y tipo, sin datos de clientes). Filtro Todas / Pendientes / Enviadas y búsqueda.
- **Detalle de tarea** con guardar, enviar, "Validar 1022 virtual" y tres pestañas:
  - **ARTEFACTOS**: Artefacto y Ubicación (selector "Select Item" con búsqueda), Número de Precinto, Calorías, Cantidad y AGREGAR.
  - **RECHAZOS**: desplegable con todos los códigos de rechazo y su texto.
  - **ACCIONES**: switch *Realizado* que cambia la lista de acciones entre REALIZADA y NO REALIZADA según el tipo de tarea, AGREGAR y Observaciones.
- Lo cargado se guarda en el navegador (localStorage). El menú ⋮ permite reiniciar.

## Datos

`data.js` se genera desde `Naturgy_Acciones_Cierre_y_Codigos_Rechazo.xlsx`:

- Hoja **Accion x OT**: `Accion_Texto` (acción), `Resultado` (REALIZADA / NO REALIZADA) y `OT_Texto` (tipo de tarea). Las acciones con resultado "N (tercer estado)" se muestran junto a las de NO REALIZADO.
- Hoja **Codigos Rechazo**: `Codigo_Rechazo` y `Texto_Referencia`.

Para regenerarlo con un Excel nuevo: `python3 tools/generar_datos.py ruta/al/archivo.xlsx` (requiere `openpyxl`).

## Correr localmente

Abrir `index.html` en el navegador. No necesita servidor ni instalación.
