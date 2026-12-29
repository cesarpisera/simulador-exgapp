# Simulador ExgAPP

Simulador web de la app móvil ExgAPP para practicar el cierre de tareas.

**Probar:** https://cesarpisera.github.io/simulador-exgapp/

## Qué incluye

- **Tareas**: ficticias (sin datos de clientes), una por cada tipo de tarea de cada contrato. Filtros por contrato y por estado (Todas / Pendientes / Enviadas), y búsqueda por código o texto.
- **Detalle de tarea** con guardar, enviar, "Validar 1022 virtual" y tres pestañas:
  - **ARTEFACTOS**: Artefacto y Ubicación (selector "Select Item" con búsqueda), Número de Precinto, Calorías, Cantidad y AGREGAR.
  - **RECHAZOS**: desplegable con todos los códigos de rechazo, agrupados por categoría.
  - **ACCIONES**: switch *Realizado* que cambia la lista de acciones entre REALIZADA y NO REALIZADA según el tipo de tarea, AGREGAR y Observaciones.
  - **FUGA** y **F1022** (solo en tareas de ATURGENCIA): FUGA con Clase, Tipo, Localización, Componente y Acción, donde cada lista depende de lo elegido en la anterior, como en la app; F1022 con Motivos, Número, Estado, Precinto y Observaciones. Las listas están en `listas_aturgencia.js`, copiadas de la app.
- **Botón (i)** en el detalle de cada tarea: abre una explicación breve del tipo de tarea y el botón VER INSTRUCTIVO. Los textos y links están en `explicaciones.js` (clave `contrato|código`); si una tarea no tiene link, muestra "Instructivo: todavía no cargado".
- Lo cargado se guarda en el navegador (localStorage). El menú ⋮ permite reiniciar.

## Datos

`data.js` se genera desde `Acciones_y_rechazos_por_contrato.xlsx`, que no está en el repositorio:

- Hoja **Detalle**: contrato, tarea, acción y resultado. "Notificación / otro" se muestra junto a NO REALIZADO; se ignoran "Anulada" y "No visitada". Las cantidades de uso no se publican.
- Hoja **Rechazos**: categoría, código y motivo. La lista es única para todos los contratos.

Las tareas de ATURGENCIA y MANTENIMIENTO/ACOMETIDA no están en ese Excel: se editan en `tools/tareas_fuera_del_excel.json`.

En `tools/generar_datos.py` se ajusta qué se omite: códigos administrativos o sin nombre (`CODIGOS_EXCLUIDOS`), tareas de un contrato puntual (`TAREAS_EXCLUIDAS`), acciones anuladas (`ACCIONES_EXCLUIDAS`) y tareas sin acciones en alguna de las dos listas (`SOLO_TAREAS_COMPLETAS`).

Para regenerarlo con un Excel nuevo: `python3 tools/generar_datos.py ruta/al/archivo.xlsx` (requiere `openpyxl`).

## Correr localmente

Abrir `index.html` en el navegador. No necesita servidor ni instalación.
