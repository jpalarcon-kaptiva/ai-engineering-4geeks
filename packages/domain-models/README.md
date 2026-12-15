# TrackFlow — Hito 2: modelos y utilidades de dominio

Versión 0.1.0 · propuesta académica · 15-12-2026

Este paquete reúne lógica TypeScript reutilizable, sin dependencia del DOM ni de un servidor salvo la demostración opcional. Está basado en el contexto de TrackFlow del monorepo académico. No conecta con datos reales ni modifica la web del Hito 1.

## Ejecutar y comprobar

Desde esta carpeta (Node.js y npm ya disponibles):

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm run typecheck
npm test
npm run demo
```

El último comando mantiene abierto el servidor local en http://localhost:3001. Abrir esa dirección en Chrome y detenerlo con Ctrl+C. Si el puerto está ocupado, en PowerShell configurar `$env:PORT = "3002"` antes de iniciar. No necesita LearnPack, Codespaces, credenciales ni servicios de pago. Tailwind se compila localmente; no usa CDN. La compilación solo incluye TypeScript; los tests utilizan el módulo integrado node:test.

## Organización

- `src/types/models.ts`: interfaces y uniones de tipos.
- `src/utils/collections.ts`: filtrado, ordenamiento estable no mutante y agrupación.
- `src/utils/search.ts`: búsqueda lineal O(n), binaria O(log n) sobre colección previamente ordenada. Retornan índice o -1; la binaria devuelve la primera coincidencia.
- `src/utils/transformations.ts`: conteos, suma, media y extremos.
- `src/utils/validations.ts`: validaciones estructurales (entrada unknown), fechas, rangos y referencias.
- `src/utils/operations.ts`: adaptaciones a envíos TrackFlow.
- `src/utils/reports.ts`: reportes con validación previa y separación de monedas.
- `src/index.ts`: exportaciones reutilizables.
- `src/demo-data.ts`, `src/demo.ts`, `index.html`: ejemplos sintéticos y laboratorio manual.
- `tests/`: verificaciones ejecutables, no pruebas oficiales de la academia.

Ejemplo TypeScript:

```typescript
import { createDemoData } from "./demo-data.js";
import { filterShipments, sortShipments, findShipmentBinary } from "./utils/operations.js";
import { createReports } from "./utils/reports.js";

const data = createDemoData();
const delivered = filterShipments(data, { country: "ES", status: "delivered" });
const sorted = sortShipments(delivered, { field: "id", direction: "asc" });
const index = findShipmentBinary(sorted, "SHP-002"); // 0
const result = createReports(data, 10);
if (result.ok) console.log(result.report);
```

## Contrato de datos y alcance

**Hechos del contexto disponible:** TrackFlow gestiona almacenes de Los Ángeles y Zaragoza, inventario por SKU, pedidos, transportistas, envíos de última milla, devoluciones, incidencias y atención B2B/B2C; necesita comparar mercados, puntualidad, costes, devoluciones y satisfacción. La documentación consultada no contiene un diccionario formal exhaustivo de nombres y tipos ni definiciones matemáticas de KPI. El Hito 2 exige coincidencia exacta con el BRIEFING; por tanto, el siguiente contrato es una **propuesta pendiente de contrastar**, no datos oficiales aprobados.

| Entidad propuesta | Función |
|---|---|
| Warehouse | Almacén (LA o ZAZ, país US o ES). |
| Client | Marca cliente y vigencia de contrato. |
| Product | SKU, nombre y propietario B2B. |
| InventoryItem | Existencia por SKU y almacén. |
| Order, OrderItem | Pedido, destino y cantidades por producto. |
| Carrier | Identidad y mercados habilitados del transportista. |
| Shipment | Seguimiento, urgencia, peso, coste, moneda, estado y fechas. |
| ReturnRecord | Producto, cantidad, motivo y ciclo de devolución. |
| Incident | Incidencia asociada a envío. |
| SupportTicket | Atención B2B/B2C y puntuación de satisfacción opcional. |
| TrackFlowData | Conjunto coherente de colecciones. |

Decisiones de diseño explícitas: nombres en inglés; IDs únicos; SKU global; cantidades enteras seguras; un envío por pedido; sin envíos parciales; fechas UTC ISO 8601 con milisegundos; costes no negativos en centavos USD/EUR, peso positivo en kg; estados cerrados y CSAT de 1 a 5. Se validan relaciones, secuencia temporal y cantidades de devolución frente al pedido, no se exigen campos o datos de otros sistemas sin respaldo documental. No implica que los transportistas de ejemplo tengan realmente esas tarifas, mercados asignados o rendimientos. No implementa selección económica real de transportistas, cotización, seguimiento externo, reserva de inventario, persistencia ni API; requieren especificaciones adicionales.

## Métricas propuestas

- Stock bajo: cantidad estrictamente menor que el umbral recibido (10 en demo). No es un umbral oficial.
- Puntualidad: enviados entregados en o antes de la fecha estimada / total de entregados.
- Tasa de devoluciones: envíos entregados con al menos una devolución aprobada, recibida o cerrada / total de entregados; no unidades devueltas ni todas las solicitudes.
- Coste por kg: coste agregado / peso agregado, **por moneda**, sin conversión.
- CSAT: promedio de puntuaciones registradas, sin respuestas no informadas.
- Un indicador sin denominador retorna null (N/D), no cero. Las sumas de colecciones vacías son cero.
- Incidencias: el reporte por transportista cuenta registros; el indicador de pantalla cuenta envíos distintos afectados.
- El laboratorio contiene cinco envíos ficticios, no muestra estadísticas reales.

Los helpers se apoyan en contratos tipados de entrada; validación de todo dato externo antes de procesar. Las operaciones principales no mutan entradas; el ordenamiento devuelve una copia superficial que mantiene referencias a entidades readonly. No se pretende congelar en runtime todos los objetos. Solo la UI y el servidor tienen efectos de entrada/salida.

## Revisión

Antes de entregar, confirmar el contrato con el briefing específico y verificar la integración con la versión aprobada del Hito 1. No marcar como cumplidos los puntos todavía pendientes de evaluación. No fusionar PR sin aprobación.
