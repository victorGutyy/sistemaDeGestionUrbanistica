# Especificación de requerimientos — Sistema de gestión Balder Ingeniería

15 oct 2026 · Víctor Gutierrez

## Introducción

Este documento reúne 112 requerimientos funcionales y 32 no funcionales del sistema de gestión para Balder Ingeniería y Mantenimiento SAS. Es la base para el desarrollo, las pruebas de aceptación y el control de cambios del alcance.

Fuentes: formulario de levantamiento (14 de octubre de 2026), entrevista y acta de reunión (14 de octubre de 2026), propuesta formal y base existente Urbanix (manual v1.0).

Reparto por etapa (verificado): Etapa 1 = 77 requerimientos funcionales (68 "Debe"), Etapa 2 = 24, Etapa 3 = 11.

Los cambios de alcance posteriores a esta versión se registran en la sección **Control de cambios** (al final). Los cambios CC-01 (11 requerimientos), CC-02 (8), CC-03 (29 funcionales y 2 no funcionales) y CC-05 (6) agregan 54 requerimientos funcionales y 2 no funcionales sin alterar los 112 y 32 originales; CC-04 ajusta RF-VEN-03 y RF-VEN-05 sin agregar requerimientos.

## Convenciones

| Elemento | Significado |
|---|---|
| RF-XXX-00 | Requerimiento funcional; las letras indican el módulo |
| RNF-XXX-00 | Requerimiento no funcional |
| Debe | Obligatorio para aceptar la etapa |
| Debería | Importante; se entrega en la etapa si no pone en riesgo la fecha |
| Podría | Deseable; se puede mover a una etapa posterior |
| Etapa 1, 2, 3 | Etapa de entrega según la propuesta formal |

## Actores del sistema

| Actor | Descripción |
|---|---|
| Gerente | Control total: configuración, usuarios, aprobación de cierres y excepciones, auditoría |
| Administrador | Operación diaria: ventas, abonos, egresos, cierres de caja, personal |
| Consulta | Solo lectura; puede tener acceso a todos los proyectos o solo a algunos (por ejemplo, el socio de La Floresta) |
| Cliente comprador | No ingresa al sistema; recibe recibos, recordatorios y avisos |
| Sistema | Procesos automáticos: mora, recordatorios, consecutivos |
| Contratista SST (CC-03) | Persona externa que gestiona la seguridad y salud en el trabajo; solo ve el módulo SST |

---

## RF — Configuración, usuarios y seguridad

### Configuración de la empresa (CFG)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-CFG-01 | El gerente registra y edita los datos de la empresa: razón social, nombre comercial, NIT, dirección, teléfonos, correo, logo y color principal | Debe | 1 |
| RF-CFG-02 | Los datos de la empresa aparecen en pantallas, recibos, reportes y correos sin estar escritos en el código | Debe | 1 |
| RF-CFG-03 | El gerente configura los parámetros de venta: porcentaje de cuota inicial por defecto (30 %), plazo máximo (12 meses) y tasa de financiación por defecto (0 %) | Debe | 1 |
| RF-CFG-04 | El gerente configura la tasa de interés de mora mensual y los días de gracia antes de cobrarla | Debe | 1 |
| RF-CFG-05 | El gerente configura los días antes del vencimiento en que el semáforo pasa a amarillo | Debe | 1 |
| RF-CFG-06 | El gerente administra las cuentas de recaudo (banco, tipo, número, alias), como Bancolombia y Davivienda | Debe | 1 |
| RF-CFG-07 | El gerente activa o desactiva medios de pago: efectivo, consignación, transferencia, Nequi y Daviplata | Debe | 1 |
| RF-CFG-08 | El gerente administra las categorías de gasto | Debe | 1 |
| RF-CFG-09 | El gerente configura el valor fijo de comisión por tipo de vendedor (asesor inmobiliario: $1.000.000; referido: $500.000) | Debe | 2 |
| RF-CFG-10 | El gerente define el texto legal del pie de los recibos | Debería | 1 |

### Usuarios, roles y acceso (USR)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-USR-01 | Ingreso con correo y contraseña; no existe registro público | Debe | 1 |
| RF-USR-02 | Roles Gerente, Administrador y Consulta, con permisos distintos | Debe | 1 |
| RF-USR-03 | El rol Consulta puede limitarse a uno o varios proyectos | Debe | 1 |
| RF-USR-04 | El gerente crea, edita, desactiva y reactiva usuarios sin borrar su historial | Debe | 1 |
| RF-USR-05 | El gerente restablece la contraseña de un usuario | Debe | 1 |
| RF-USR-06 | El usuario recupera su contraseña por correo con un enlace de un solo uso | Debería | 2 |
| RF-USR-07 | La sesión se cierra sola tras un tiempo de inactividad configurable | Debe | 1 |
| RF-USR-08 | El sistema permite agregar roles nuevos (por ejemplo, jurídico) sin reescribir el código | Debería | 1 |
| RF-USR-09 | Un usuario no puede desactivar su propia cuenta | Debe | 1 |

---

## RF — Proyectos, lotes, clientes y ventas

### Proyectos y lotes (PRY)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-PRY-01 | Crear un proyecto con nombre, ubicación, municipio, área total, valor y fecha de compra del predio | Debe | 1 |
| RF-PRY-02 | Organizar un proyecto en manzanas; las manzanas son opcionales | Debe | 1 |
| RF-PRY-03 | Crear lotes con número, manzana, área, medidas o linderos, valor por m² opcional y precio de venta | Debe | 1 |
| RF-PRY-04 | Mostrar área total, subdividida y disponible del proyecto, y advertir si un lote excede el área disponible | Debe | 1 |
| RF-PRY-05 | Manejar los estados del lote: disponible, separado, vendido, escriturado y desistido | Debe | 1 |
| RF-PRY-06 | Cambiar el estado del lote solo mediante acciones del sistema (separar, vender, escriturar, desistir), registrando fecha y usuario | Debe | 1 |
| RF-PRY-07 | Registrar cambios de precio de un lote con fecha, usuario y valor anterior | Debe | 1 |
| RF-PRY-08 | Finalizar y reactivar un proyecto; un proyecto finalizado no admite lotes nuevos y conserva su historial | Debe | 1 |
| RF-PRY-09 | Consultar los lotes por proyecto, manzana y estado, con filtros y búsqueda | Debe | 1 |
| RF-PRY-10 | Marcar el lote como escriturado con fecha y datos de la escritura cuando el cliente termina de pagar | Debería | 1 |

### Clientes (CLI)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-CLI-01 | Registrar clientes con nombre, tipo y número de documento, teléfono, correo y dirección | Debe | 1 |
| RF-CLI-02 | Impedir clientes duplicados por número de documento | Debe | 1 |
| RF-CLI-03 | Ver la ficha del cliente con sus lotes, ventas, abonos, saldo y estado de mora | Debe | 1 |
| RF-CLI-04 | Registrar la autorización de tratamiento de datos personales del cliente | Debería | 1 |

### Ventas (VEN)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-VEN-01 | Separar un lote con valor y fecha límite opcionales antes de formalizar la venta | Debe | 1 |
| RF-VEN-02 | Registrar una venta de contado o financiada | Debe | 1 |
| RF-VEN-03 | Definir la cuota inicial en porcentaje o en valor; por defecto, el porcentaje configurado | Debe | 1 |
| RF-VEN-04 | Generar automáticamente el plan de cuotas mensuales sin interés, con fechas y valores | Debe | 1 |
| RF-VEN-05 | Exigir motivo y autorización del gerente cuando el plazo supere el máximo (la cuota inicial es libre y solo se avisa si queda por debajo de la sugerida; ver CC-04) | Debe | 1 |
| RF-VEN-06 | Adjuntar a la venta uno o varios documentos firmados (PDF o imagen) | Debe | 1 |
| RF-VEN-07 | Registrar el vendedor de la venta: asesor inmobiliario o referido, con nombre, documento y teléfono | Debe | 1 |
| RF-VEN-08 | Registrar el desistimiento de una venta con motivo, fecha y valor a devolver o retener, sin borrar sus abonos ni recibos | Debe | 1 |
| RF-VEN-09 | Permitir más de un comprador por venta (copropietarios) | Podría | 1 |
| RF-VEN-10 | Consultar el detalle de la venta: plan de cuotas con su estado, abonos, saldo y documentos | Debe | 1 |

---

## RF — Abonos, recibos, cierre de caja y cartera

### Abonos y recibos de caja (REC)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-REC-01 | Registrar un abono con venta, valor, fecha, medio de pago, cuenta destino, referencia y usuario que lo recibe | Debe | 1 |
| RF-REC-02 | Adjuntar el soporte de pago del cliente (foto o PDF) al abono | Debe | 1 |
| RF-REC-03 | Aplicar el abono a las cuotas en orden de vencimiento, permitiendo abonos parciales y abonos que cubren varias cuotas | Debe | 1 |
| RF-REC-04 | Generar al guardar el abono un recibo de caja en PDF con consecutivo único, sin repetidos ni saltos | Debe | 1 |
| RF-REC-05 | El recibo incluye datos de la empresa, número, fecha, cliente, proyecto, manzana, lote, valor en números y letras, medio de pago, cuotas cubiertas, saldo anterior, saldo nuevo y quien recibió | Debe | 1 |
| RF-REC-06 | Un recibo emitido no se puede editar ni borrar | Debe | 1 |
| RF-REC-07 | Anular un recibo con motivo obligatorio, usuario y fecha; el recibo queda visible con la marca "ANULADO" | Debe | 1 |
| RF-REC-08 | Al anular un recibo se revierte su efecto en cuotas y saldo, y el consecutivo no se reutiliza | Debe | 1 |
| RF-REC-09 | Volver a descargar o imprimir cualquier recibo en cualquier momento | Debe | 1 |
| RF-REC-10 | Los abonos por consignación o transferencia quedan "por verificar" hasta que el administrador los confirma contra el extracto | Debería | 2 |

### Cierre de caja (CAJ)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-CAJ-01 | El administrador genera un cierre de caja diario, semanal o quincenal | Debe | 1 |
| RF-CAJ-02 | El cierre muestra abonos y egresos del período, con totales por medio de pago y por cuenta | Debe | 1 |
| RF-CAJ-03 | El cierre compara el efectivo esperado con el efectivo contado y muestra la diferencia | Debe | 1 |
| RF-CAJ-04 | El cierre pasa por los estados borrador, cerrado (administrador) y aprobado o devuelto con observación (gerente) | Debe | 1 |
| RF-CAJ-05 | Los movimientos de un cierre aprobado no se pueden editar; solo se anulan, y la anulación aparece en el siguiente cierre | Debe | 1 |
| RF-CAJ-06 | Exportar el cierre de caja a PDF | Debería | 1 |

### Cartera y mora (CAR)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-CAR-01 | Asignar a cada cliente un semáforo: verde (al día), amarillo (próximo a vencer) y rojo (en mora) | Debe | 1 |
| RF-CAR-02 | Calcular el interés de mora solo sobre el saldo vencido, con la tasa y los días de gracia configurados | Debe | 1 |
| RF-CAR-03 | Generar el estado de cuenta del cliente: total vendido, pagado, saldo, cuotas vencidas, interés de mora y próxima cuota | Debe | 1 |
| RF-CAR-04 | Consultar la cartera vencida por proyecto y consolidada, con acceso directo a la venta de cada cliente | Debe | 1 |
| RF-CAR-05 | Clasificar la cartera por edades de mora (1–30, 31–60, 61–90 y más de 90 días) | Debería | 2 |
| RF-CAR-06 | Registrar el pago del interés de mora por separado del abono a capital | Debería | 1 |

---

## RF — Ingresos y egresos, auditoría y migración

### Ingresos y egresos (EGR)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-EGR-01 | Registrar un egreso con fecha, valor, categoría, proyecto (o gastos generales), descripción, medio de pago, cuenta y usuario | Debe | 1 |
| RF-EGR-02 | Exigir soporte adjunto en cada egreso, o un motivo cuando no exista soporte | Debe | 1 |
| RF-EGR-03 | Registrar ingresos que no vienen de ventas (por ejemplo, otros servicios) con categoría y proyecto | Debería | 1 |
| RF-EGR-04 | Anular un egreso con motivo, sin borrarlo | Debe | 1 |
| RF-EGR-05 | Calcular la utilidad por proyecto: recaudado (cuotas iniciales y abonos no anulados) menos egresos del proyecto | Debe | 1 |
| RF-EGR-06 | Mostrar por proyecto el valor total vendido, el recaudado y el saldo por cobrar | Debe | 1 |
| RF-EGR-07 | Mostrar el consolidado de ingresos, egresos y saldo de la empresa por rango de fechas | Debe | 1 |

### Auditoría (AUD)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-AUD-01 | Registrar quién creó, modificó o anuló ventas, abonos, recibos, egresos, cierres, precios, estados de lote, configuración y usuarios, con fecha, hora y valores antes y después | Debe | 1 |
| RF-AUD-02 | El gerente consulta la auditoría con filtros por fecha, usuario y tipo de registro | Debe | 1 |
| RF-AUD-03 | Ningún usuario puede editar ni borrar los registros de auditoría | Debe | 1 |

### Migración desde Excel (MIG)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-MIG-01 | Descargar plantillas de Excel para proyectos y lotes, clientes, ventas con su plan de cuotas y abonos históricos | Debe | 1 |
| RF-MIG-02 | Cargar las plantillas en modo de prueba, que valida y muestra errores y diferencias sin guardar | Debe | 1 |
| RF-MIG-03 | Guardar la carga solo con confirmación del usuario | Debe | 1 |
| RF-MIG-04 | Marcar los abonos históricos como importados, con una serie de recibos distinta a la real | Debe | 1 |
| RF-MIG-05 | Generar un reporte de conciliación de saldos importados para revisarlo con el gerente | Debería | 1 |

---

## RF — Notificaciones, comisiones, panel y reportes

### Notificaciones (NOT)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-NOT-01 | Enviar el recibo en PDF al correo del cliente al registrar un abono | Debe | 2 |
| RF-NOT-02 | Enviar recordatorios de cuota antes del vencimiento, con los días configurados | Debe | 2 |
| RF-NOT-03 | Enviar avisos de mora periódicos a clientes con cuotas vencidas | Debe | 2 |
| RF-NOT-04 | Abrir WhatsApp con el número del cliente y el mensaje prellenado (recibo, recordatorio o aviso de mora) | Debe | 2 |
| RF-NOT-05 | No enviar dos veces el mismo recordatorio para la misma cuota | Debe | 2 |
| RF-NOT-06 | Registrar cada notificación con tipo, canal, fecha, destinatario y resultado | Debería | 2 |
| RF-NOT-07 | Alertar en el panel sobre consignaciones pendientes de verificar y su antigüedad | Debería | 2 |

### Comisiones (COM)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-COM-01 | Generar la comisión automáticamente al registrar una venta con vendedor, con el valor fijo de su tipo | Debe | 2 |
| RF-COM-02 | Manejar los estados de la comisión: pendiente, pagada (fecha, medio y soporte) y anulada (con motivo) | Debe | 2 |
| RF-COM-03 | Al pagar una comisión, crear automáticamente el egreso en la categoría Comisiones del proyecto | Debe | 2 |
| RF-COM-04 | Al desistir una venta, avisar si su comisión está pendiente o pagada para que el gerente decida | Debería | 2 |

### Panel y reportes (REP)

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-REP-01 | Panel del gerente por rango de fechas y proyecto: recaudado, egresos, utilidad, cartera al día, por vencer y vencida, interés de mora y lotes por estado | Debe | 2 |
| RF-REP-02 | Mostrar en el panel comisiones pendientes, cierres por aprobar y consignaciones por verificar | Debería | 2 |
| RF-REP-03 | Reporte de estado de cuenta por cliente | Debe | 1 |
| RF-REP-04 | Reporte de recaudo por fechas, proyecto, medio de pago, cuenta y usuario | Debe | 2 |
| RF-REP-05 | Reporte de cartera por edades de mora | Debe | 2 |
| RF-REP-06 | Reporte de egresos por categoría y proyecto | Debe | 2 |
| RF-REP-07 | Reporte de inventario de lotes por estado | Debe | 2 |
| RF-REP-08 | Reporte de comisiones por vendedor, estado y fechas | Debe | 2 |
| RF-REP-09 | Informe de proyecto para el socio: ventas, recaudo, egresos, utilidad y cartera de un solo proyecto | Debe | 2 |
| RF-REP-10 | Exportar todos los reportes a PDF y Excel | Debe | 2 |

---

## RF — Personal

El módulo de personal registra y controla; no liquida nómina ni transmite a la DIAN.

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-PER-01 | Registrar trabajadores con nombre, documento, teléfono, contacto de emergencia, cargo, valor acordado y periodicidad de pago (semanal o quincenal) | Debe | 3 |
| RF-PER-02 | Registrar el tipo de contrato (por defecto obra o labor), fecha de ingreso, fecha de salida y motivo | Debe | 3 |
| RF-PER-03 | Asignar trabajadores a proyectos y conservar el historial de asignaciones | Debe | 3 |
| RF-PER-04 | Registrar afiliaciones a EPS, fondo de pensión, caja de compensación y ARL (con clase de riesgo), con fecha y certificado adjunto | Debe | 3 |
| RF-PER-05 | Alertar sobre trabajadores activos sin alguna afiliación o sin certificado | Debería | 3 |
| RF-PER-06 | Adjuntar documentos del trabajador: contrato, cartas de renuncia, certificados y otros | Debe | 3 |
| RF-PER-07 | Registrar pagos por período con valor devengado, novedades digitadas (horas extra, descuentos, anticipos, incapacidades) y valor neto | Debe | 3 |
| RF-PER-08 | Generar el recibo de pago de nómina en PDF con consecutivo propio, descargable y enviable por correo | Debe | 3 |
| RF-PER-09 | Cada pago crea un egreso en la categoría Nómina del proyecto asignado (o gastos generales) | Debe | 3 |
| RF-PER-10 | Reporte de costo de mano de obra por proyecto y por período | Debe | 3 |
| RF-PER-11 | Listado de personal activo con sus afiliaciones, exportable a Excel para el contador y la PILA | Debería | 3 |

---

## Requerimientos no funcionales

Todos son de prioridad Debe, salvo que se indique otra cosa. Cada uno incluye cómo se verifica en las pruebas de aceptación.

### Seguridad (SEG)

| ID | Requerimiento | Cómo se verifica |
|---|---|---|
| RNF-SEG-01 | Toda la comunicación viaja cifrada por HTTPS | El navegador muestra conexión segura; HTTP redirige a HTTPS |
| RNF-SEG-02 | Las contraseñas se guardan con un algoritmo de hash seguro (bcrypt o argon2) y tienen mínimo 8 caracteres | Revisión de código y prueba de registro |
| RNF-SEG-03 | Los permisos se validan en el servidor en cada operación, no solo ocultando botones | Una cuenta de Consulta que llama directo al servicio para guardar recibe rechazo |
| RNF-SEG-04 | Un usuario de Consulta limitado a un proyecto no puede ver datos de otros proyectos por ningún medio | Prueba con usuario del socio de La Floresta |
| RNF-SEG-05 | Los archivos adjuntos solo se descargan con sesión válida y permiso sobre el registro | Enlace de un soporte abierto sin sesión es rechazado |
| RNF-SEG-06 | Bloqueo temporal de la cuenta tras 5 intentos fallidos de ingreso | Prueba con contraseña errónea |
| RNF-SEG-07 | Ningún secreto (claves, contraseñas de servicios) está escrito en el código fuente | Revisión del repositorio |

### Integridad de la información (INT)

| ID | Requerimiento | Cómo se verifica |
|---|---|---|
| RNF-INT-01 | El consecutivo de recibos es único aun con registros simultáneos | Prueba automática de concurrencia |
| RNF-INT-02 | Los valores de dinero se guardan como enteros o decimales exactos, nunca como punto flotante | Revisión del modelo de datos |
| RNF-INT-03 | La información de negocio no se borra; se anula, desactiva o finaliza | No existe opción de borrado en ventas, abonos, recibos ni egresos |
| RNF-INT-04 | Las operaciones de dinero se ejecutan en transacciones: se guardan completas o no se guardan | Prueba con error simulado a mitad de un abono |
| RNF-INT-05 | La lógica de dinero (plan de cuotas, aplicación de abonos, anulación, mora, cierre) tiene pruebas automáticas | Reporte de pruebas en verde |

### Rendimiento (REN)

| ID | Requerimiento | Cómo se verifica |
|---|---|---|
| RNF-REN-01 | Las pantallas de consulta cargan en menos de 2 segundos con conexión normal | Medición con 10 proyectos, 1.000 lotes y 5.000 abonos de prueba |
| RNF-REN-02 | El estado de cuenta de un cliente se obtiene en menos de 1 minuto desde que se busca | Prueba cronometrada con el administrador |
| RNF-REN-03 | Los reportes en PDF o Excel se generan en menos de 10 segundos | Prueba con el volumen de RNF-REN-01 |
| RNF-REN-04 | El sistema soporta al menos 10 usuarios simultáneos sin degradarse | Prueba de carga básica |

### Disponibilidad y respaldo (DIS)

| ID | Requerimiento | Cómo se verifica |
|---|---|---|
| RNF-DIS-01 | Disponibilidad mínima de 99 % mensual, excluyendo mantenimientos avisados | Monitoreo del servidor |
| RNF-DIS-02 | Copia de seguridad automática diaria de la base de datos y los adjuntos, conservada al menos 30 días | Registro de copias y prueba de restauración |
| RNF-DIS-03 | Restauración completa posible en menos de 4 horas ante una falla | Simulacro de restauración |

### Usabilidad (USA)

| ID | Requerimiento | Cómo se verifica |
|---|---|---|
| RNF-USA-01 | Interfaz en español de Colombia, con fechas dd/mm/aaaa y moneda $1.234.567 | Revisión de pantallas |
| RNF-USA-02 | Registrar un abono toma máximo 3 pasos desde la ficha del cliente | Prueba con el administrador |
| RNF-USA-03 | Mensajes de error claros que dicen qué pasó y cómo corregirlo | Revisión de formularios |
| RNF-USA-04 | Un usuario nuevo aprende las tareas básicas en una sesión de capacitación de 2 horas | Observación en la capacitación |
| RNF-USA-05 | Manual de usuario en español con capturas de pantalla | Entrega del manual |

### Compatibilidad (COM)

| ID | Requerimiento | Cómo se verifica |
|---|---|---|
| RNF-COM-01 | Funciona en las dos últimas versiones de Chrome, Edge y Firefox | Prueba en cada navegador |
| RNF-COM-02 | Diseño adaptable al celular desde 360 px de ancho; registrar abonos y consultar estados de cuenta funciona en un Android de gama media | Prueba en celular real |
| RNF-COM-03 | Exportaciones que abren correctamente en Excel y en cualquier lector de PDF | Apertura de los archivos generados |

### Mantenibilidad y portabilidad (MAN)

| ID | Requerimiento | Cómo se verifica |
|---|---|---|
| RNF-MAN-01 | Datos de la empresa y reglas de negocio con números son configurables; no están escritos en el código | Cambio de NIT o tasa de mora desde la configuración, sin tocar código |
| RNF-MAN-02 | Código en repositorio Git, con documentación de instalación y despliegue | Revisión del repositorio |
| RNF-MAN-03 | Almacenamiento de archivos intercambiable (disco local o servicio compatible con S3) sin cambiar la lógica de negocio | Revisión de arquitectura |

### Legal y cumplimiento (LEG)

| ID | Requerimiento | Cómo se verifica |
|---|---|---|
| RNF-LEG-01 | Tratamiento de datos personales conforme a la Ley 1581 de 2012 | Autorización registrada por cliente y política de datos disponible |
| RNF-LEG-02 | Los servicios en la nube se contratan a nombre de la empresa, y la empresa puede exportar todos sus datos a Excel en cualquier momento | Exportación completa de datos |

---

## Restricciones, fuera del alcance y puntos por confirmar

### Restricciones

- Aplicación web en la nube; no se instala en los equipos.
- Base de datos relacional PostgreSQL.
- Se construye sobre la base genérica Urbanix; el desarrollador conserva sus derechos (Forma A de la propuesta).
- Los servicios en la nube y el dominio se contratan a nombre de la empresa y los paga la empresa.
- Presupuesto del desarrollo: $10.000.000 COP en tres etapas; cronograma de unas 11 semanas desde la aprobación.

### Fuera del alcance

- Liquidación automática de nómina, seguridad social y prestaciones, y transmisión de nómina electrónica a la DIAN. Excepción registrada en CC-03: la liquidación de apoyo de incapacidades y licencias (quién paga cada día y cuánto); la nómina, la PILA, las prestaciones y la nómina electrónica siguen fuera.
- Exámenes médicos ocupacionales, investigación de accidentes e incidentes, matriz de peligros, reporte de accidentes a la ARL, indicadores de accidentalidad y autoevaluación de estándares mínimos de SST (CC-03 solo incluye lo que trae el libro de la empresa).
- Contabilidad general.
- Facturación electrónica.
- Pagos en línea (PSE y tarjetas).
- Firma electrónica dentro de la plataforma. Para la carta de descuento de préstamos (CC-01) se genera el PDF y se adjunta firmado en papel; la firma electrónica queda como adicional.
- Portal del cliente, PQRS y app móvil nativa.
- Contratos de alquiler de maquinaria con tarifas, horómetro, cartera de cobros y alertas de mantenimiento (CC-02 incluye solo el registro de equipos y su utilidad).
- Integración de la página web y registro de la línea de reformas de casas (se cotizan aparte). Excepción registrada en CC-01: solo se incluye el seguimiento de ingresos y egresos de los proyectos de remodelación; cotizaciones, avance y presupuesto de obra siguen fuera.

### Puntos por confirmar con la empresa

| Punto | Requerimientos afectados |
|---|---|
| Tasa exacta de interés de mora y desde qué día se cobra | RF-CFG-04, RF-CAR-02 |
| Lista de los 6 proyectos con sus manzanas y lotes | RF-PRY-01 a RF-PRY-03, RF-MIG-01 |
| Funciones de la abogada en el sistema y si necesita un rol propio | RF-USR-02, RF-USR-08 |
| Números de las cuentas de recaudo y uso de Nequi o Daviplata | RF-CFG-06, RF-CFG-07 |
| Si se manejarán varios compradores por venta | RF-VEN-09 |
| Cómo se cobra el interés de mora: junto con la cuota o por separado | RF-CAR-06 |
| Software contable del contador externo y formato de reportes que necesita | RF-REP-10, RF-PER-11 |
| Logo de la empresa en buena calidad | RF-CFG-01 |

---

## Control de cambios

### CC-01 · 16 de octubre de 2026 · Proyectos de remodelación, préstamos a trabajadores y flujo de caja

**Origen:** solicitud del cliente por llamada con el desarrollador (16 de octubre de 2026).

**Estado:** aprobado por el desarrollador para el diseño; **pendiente la confirmación comercial con el cliente** (si entra en el presupuesto de $10.000.000 o se cotiza como adicional).

**Resumen:** (1) el sistema maneja proyectos de venta de lotes y de remodelación de casas, con el dinero de cada proyecto independiente; (2) los préstamos a trabajadores se controlan con una alerta antes de cada nómina y una carta de autorización de descuento; (3) el flujo de caja se consulta por día, semana, quincena, mes y proyecto.

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-PRY-11 | Cada proyecto tiene un tipo: venta de lotes o remodelación. Un proyecto de remodelación no tiene manzanas ni lotes; solo ingresos y egresos propios | Debe | 1 |
| RF-CFG-11 | El gerente administra las categorías de ingreso (por ejemplo: cuota inicial, abono, anticipo de remodelación, otros) | Debe | 1 |
| RF-CFG-12 | El gerente configura la fecha de pago de la nómina: día de la semana para el pago semanal y fechas del pago quincenal | Debe | 3 |
| RF-EGR-08 | Cada proyecto tiene una sección de finanzas con sus ingresos y egresos detallados (fecha, tipo, categoría, descripción, valor, medio de pago, cuenta, soporte y usuario), con totales de ingresos, egresos y utilidad filtrables por período | Debe | 1 |
| RF-EGR-09 | Cada ingreso o egreso registra el tercero (nombre y documento del proveedor o cliente) y el número de factura o recibo | Debería | 1 |
| RF-REP-11 | Reporte de flujo de caja por día, semana, quincena o mes, para toda la empresa o por proyecto, con ingresos, egresos y saldo acumulado; exportable a PDF y Excel | Debe | 2 |
| RF-PER-12 | Registrar préstamos a trabajadores: fecha, valor, forma de pago, número de cuotas, saldo y estado | Debe | 3 |
| RF-PER-13 | Alertar el día antes de cada fecha de nómina sobre los trabajadores con préstamo pendiente de descuento, en el panel y por correo | Debe | 3 |
| RF-PER-14 | Generar en PDF la carta de autorización de descuento con los datos del trabajador y del préstamo (nombre, documento, cargo, fecha, valor, cuotas y forma de pago) | Debe | 3 |
| RF-PER-15 | Compartir la carta por WhatsApp con un enlace de mensaje listo y adjuntar la carta firmada en la ficha del trabajador; no se activa el descuento de un préstamo sin la carta firmada adjunta | Debe | 3 |
| RF-PER-16 | Al registrar el pago de nómina, proponer el descuento de las cuotas de préstamo pendientes como novedad y actualizar el saldo del préstamo | Debería | 3 |

**Decisiones del desarrollador sobre el alcance:**
- La carta se firma en papel (o con la firma que la empresa ya use) y se adjunta escaneada o fotografiada. **La firma electrónica dentro de la plataforma no se incluye**; queda como adicional pendiente del concepto de la abogada de la empresa sobre su validez para descuentos de nómina.
- El envío por WhatsApp es un enlace de mensaje preparado (gratis); el envío automático por la API de WhatsApp Business no se incluye.
- La carta nunca queda en blanco: incluye valor, cuotas y forma de pago del préstamo.
- Los proyectos de remodelación solo incluyen seguimiento de ingresos y egresos. Cotizaciones, avance de obra y presupuesto de obra siguen fuera del alcance.

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Si el cambio entra en el presupuesto de $10.000.000 o se cotiza como adicional | CC-01 completo |
| Si en una remodelación se debe registrar también el cliente de la obra y el valor del contrato | RF-PRY-11 |
| Si el préstamo se descuenta en una sola nómina o en cuotas, y quién lo aprueba | RF-PER-12, RF-PER-16 |
| Definición de la quincena (propuesta: del 1 al 15 y del 16 al fin de mes) | RF-CFG-12, RF-REP-11 |
| Si el cliente necesita más campos en cada ingreso o egreso (por ejemplo, centro de costo) | RF-EGR-08, RF-EGR-09 |
| Concepto de la abogada sobre la carta de autorización y el descuento en la liquidación final | RF-PER-14, RF-PER-15 |

### CC-02 · 16 de octubre de 2026 · Maquinaria amarilla y su alquiler

**Origen:** dato que la empresa había omitido: tiene maquinaria amarilla que también alquila. Sus ingresos y egresos deben quedar soportados en el sistema.

**Estado:** aprobado por el desarrollador para el diseño; **pendiente la confirmación comercial con el cliente**, junto con CC-01.

**Resumen:** los equipos de maquinaria se registran uno por uno (sin límite de cantidad ni de tipos; se espera del orden de diez) y cada ingreso o egreso se asigna a un equipo, para ver la utilidad de cada máquina por separado.

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-PRY-12 | Existe el tipo de proyecto Maquinaria, que agrupa el alquiler de equipos; no tiene manzanas ni lotes | Debe | 1 |
| RF-MAQ-01 | Registrar los equipos de maquinaria, sin límite de cantidad ni de tipos, con nombre, tipo, marca, modelo, año, placa o serie y estado (activo, en mantenimiento, fuera de servicio) | Debe | 1 |
| RF-MAQ-02 | El gerente administra la lista de tipos de equipo (por ejemplo: excavadora, retroexcavadora, volqueta) | Debería | 1 |
| RF-MAQ-03 | Cada ingreso o egreso de un proyecto de maquinaria se asigna a un equipo, o se marca como gasto general de la flota, y lleva soporte adjunto o motivo | Debe | 1 |
| RF-MAQ-04 | El ingreso por alquiler registra el cliente (nombre y documento), el período alquilado y el valor | Debería | 1 |
| RF-MAQ-05 | Mostrar por equipo los ingresos, egresos y utilidad por rango de fechas, y comparar todos los equipos en un solo listado; exportable a PDF y Excel | Debe | 2 |
| RF-MAQ-06 | Categorías de gasto propias de la maquinaria (combustible, mantenimiento, repuestos, operario, transporte del equipo), administrables por el gerente | Debería | 1 |
| RF-MAQ-07 | Un equipo no se borra: se da de baja conservando todos sus movimientos | Debe | 1 |

**Decisiones del desarrollador sobre el alcance:**
- Se incluye el registro de equipos y la utilidad por equipo. **No se incluyen** contratos de alquiler con tarifas por hora, día o mes, horómetro de salida y regreso, cartera de cobros de alquileres ni alertas de mantenimiento; se cotizan aparte cuando la empresa ya use el sistema.
- La cantidad de equipos del ejemplo (diez) es solo una referencia: el sistema no limita su número.

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Si el alquiler se cobra siempre de contado; si hay cobros a crédito, se necesitaría cartera de alquileres (fuera de este cambio) | RF-MAQ-04 |
| Si se usan las máquinas en proyectos propios y se quiere cobrar internamente ese uso al proyecto | RF-MAQ-03 |
| Categorías de gasto que la empresa maneja para la maquinaria | RF-MAQ-06 |
| Cantidad y tipos de equipos actuales, para la carga inicial | RF-MAQ-01, RF-MAQ-02 |

### CC-03 · 28 de octubre de 2026 · Seguridad social y salud ocupacional (SST)

**Origen:** solicitud del cliente enviada al desarrollador el 28 de octubre de 2026: un libro de Excel de especificación (`SST_Seguridad_Social_Especificacion.xlsx`, con datos de ejemplo ficticios) y una nota de voz. La empresa quiere el módulo en el área administrativa por razones jurídicas, completo y funcionando de una vez, y lo usaría un contratista externo de SST.

**Estado:** aprobado por el desarrollador para el diseño; **pendiente la confirmación comercial con el cliente** (se cotiza como adicional: no está en el presupuesto de $10.000.000), junto con CC-01 y CC-02.

**Avance de construcción:** la **Fase A está construida, probada y desplegada en producción (28/10/2026)**: parámetros legales por año con validación del asesor, catálogos de entidades y clases de riesgo de la ARL, ficha ampliada del trabajador (edición, retiro, afiliaciones con historial, documentos, autorización de datos de salud, auxilio de transporte y tasa de la ARL calculados), rol Contratista SST con una puerta propia que nunca consulta salarios ni pagos, y la pantalla `/sst` con alertas. Detalles que quedaron como decisión del desarrollador, a confirmar con el cliente: se exigen las cinco afiliaciones (EPS, pensión, cesantías, ARL y caja) a todo trabajador activo salvo quien presta servicios por su cuenta; el contratista SST no ve ni adjunta contratos; la autorización de datos de salud la registra quien tenga permiso SST de gestión; el retiro no cierra solo las afiliaciones. La **Fase B está construida y probada (28/10/2026)**: catálogo de EPP con vida útil, entregas con reposición calculada y alertas (al día, por reponer, vencido), plan de trabajo anual con cronograma mensual, alertas y copia de un año a otro, plan de capacitación con asistencia, firma, calificación y cobertura, adjuntos de actas y evidencias, y avisos por correo (una vez por estado, con historial) más un resumen de alertas en el panel. Decisiones del desarrollador, aprobadas el 28/10/2026 y a confirmar con el cliente: el resumen de EPP por reponer va a un "Correo de avisos SST" configurable (sin él, solo se ve en el panel); la anticipación de todas las alertas es un solo parámetro (15 días por defecto); los asistentes reales son los registrados y la cobertura es reales sobre programados; el catálogo de EPP del libro del cliente se siembra como referencia para ajustar. La **Fase C está construida, probada y desplegada en producción (28/10/2026)**: tipos de ausentismo (nueve, editables, con porcentaje y regla de pago) y CIE-10 (122 códigos de referencia, editables); registro de incapacidades y licencias con validaciones (sin traslape, diagnóstico obligatorio donde corresponde, prórrogas encadenadas que acumulan días) y certificados adjuntos; liquidación día por día de quién paga cada día y cuánto (empleador, EPS, ARL, AFP, laborado o descuento) con los parámetros legales del año guardados como foto en cada registro, y corrección manual con motivo que conserva el cálculo original; seguimiento del recobro a la EPS, la ARL o el fondo de pensiones (pendiente, radicado, pagado o rechazado), sin transmitir nada a ninguna entidad; resumen mensual del año con porcentaje de ausentismo; novedades del mes para la nómina en pantalla y Excel; y, al registrar un pago de nómina, una propuesta de novedades de incapacidad y de descuento para los días del período pagado, que el usuario agrega o descarta (RF-SST-11). El diagnóstico y las observaciones son datos de salud: solo los ve quien tenga `sst.diagnosticos_ver` (gerente y contratista SST, no el administrador), cada consulta queda en la auditoría y la auditoría nunca los guarda; los valores solo los ve quien tenga `sst.valores_ver` (gerente y administrador, no el contratista). Decisiones y supuestos del desarrollador que el asesor laboral debe validar (los porcentajes y valores de 2026 se siembran SIN VALIDAR): los días a cargo del empleador de una incapacidad general se pagan al porcentaje del primer tramo; la AFP paga desde el día 181 al porcentaje del segundo tramo; el piso de un SMMLV diario aplica solo a incapacidades; el día de un accidente de trabajo se paga como laborado; la base de liquidación es el salario dividido en los días base del mes (la opción de usar el IBC, RF-SST-07, queda diferida); el redondeo es a pesos enteros, mitad hacia arriba, por pagador y mes; un ausentismo que cruza de año usa los parámetros del año en que empieza. La propuesta de novedades, también por validar: la novedad de incapacidad es el valor diario por los días que paga una entidad (EPS, ARL o AFP) dentro del período; la de descuento es el valor de los días de licencia no remunerada o ausencia injustificada; los días a cargo del empleador no generan novedad (se pagan con el salario) y el sistema avisa. Un contador de recobros por radicar aparece en la pestaña Ausentismo y en el panel (no suma en las alertas: no tiene plazo). La **Fase D (reportes, carga desde Excel, manual y despliegue) está construida, probada y desplegada en producción (29/10/2026)**; avanzó por pasos. **D.1, reportes de SST en el servidor (RF-SST-22), está construida y probada (29/10/2026)**: cinco reportes en pantalla, PDF y Excel con el motor común de reportes: resumen mensual de ausentismo, detalle por registro, EPP entregados y por reponer, plan de trabajo con su avance y cumplimiento, y capacitaciones con su cobertura. Rutas `sst/reportes` con el permiso `sst.ver` (gerente, administrador y contratista SST; Consulta no entra). Ningún reporte lleva diagnóstico ni observaciones, para ningún rol (RNF-SEG-08); los valores en pesos del ausentismo van en una tabla aparte que solo existe para quien tiene `sst.valores_ver`, y bajar un reporte queda en la auditoría (`SST_REPORTE_EXPORTAR`). **D.2, la pestaña "Reportes" en `/sst`, está construida y verificada en el navegador (29/10/2026)**: elegir el reporte, filtros según el reporte (año, mes, fechas, trabajador, tipo de ausentismo, estado), vista previa en pantalla y descarga en PDF o Excel; se ve igual en el celular desde 360 px. **D.3, la carga desde Excel en el servidor (RF-SST-23), está construida y probada (29/10/2026)**: rutas `importacion/sst` (plantilla, prueba previa, confirmación y lista; solo el gerente), con cuatro hojas (Trabajadores, Ausentismos, Entregas EPP y Asistencias) en una plantilla BORRADOR a ajustar al libro real del cliente. Cada fila pasa por los mismos servicios y reglas que las pantallas (traslapes, tipo, diagnóstico CIE-10, prórrogas, parámetros legales del año, fecha de ingreso, catálogos de EPP y capacitaciones) y por la auditoría. La prueba previa corre la carga de verdad dentro de una transacción que siempre se revierte (no guarda nada); la confirmación exige el mismo archivo (huella) y cero errores, y guarda todo o nada. Decisiones y supuestos del desarrollador, aprobados el 29/10/2026 y por validar: el ausentismo se liquida con el salario ACTUAL del trabajador (el sistema no guarda salarios del pasado) y con los parámetros legales del año en que empieza (hoy solo está sembrado 2026: un ausentismo de otro año falla hasta crear ese año en Configuración); los trabajadores que ya existen se reutilizan sin modificarlos; la carga no crea elementos de EPP ni capacitaciones (deben existir antes); una prórroga exige los días previos; los certificados no se cargan. Esta fase trae una migración aditiva (`Importacion.tipo`, por defecto VENTAS) que separa las cargas de ventas de las de SST. **D.4, la pantalla de la carga, está construida y verificada en el navegador (29/10/2026)**: dentro de "Importar Excel" hay ahora dos pestañas (Ventas y abonos, y Seguridad y salud), con descarga de la plantilla, subida del archivo, prueba previa que muestra errores y avisos por hoja, fila y columna, confirmación explícita y lista de cargas anteriores; solo la ve el gerente (también hay un enlace "Cargar desde Excel" en Seguridad y salud). **D.5, el manual de usuario, está hecho (29/10/2026, versión 1.2)**: el capítulo de Seguridad y salud suma el ausentismo (registro, liquidación de apoyo, corrección, recobros, resumen mensual, novedades y lo que ve cada rol), los reportes de SST y la carga desde Excel, con 20 figuras nuevas, y se actualizaron Nómina, Importar desde Excel, Configuración, los permisos de cada rol, el glosario y las preguntas frecuentes. **D.6, cierre**: verificación completa el 29/10/2026 (1.606 pruebas unitarias y 450 e2e en verde, tipos, lint y builds sin errores, 28 migraciones al día). **Se desplegó en producción el 29/10/2026**: la versión traía UNA migración aditiva (`20261029150831_importacion_tipo`) y ningún catálogo nuevo, así que bastó una copia manual y `desplegar.sh`; no hizo falta `sembrar-catalogos.sh`. Queda por comprobar en pantalla, con el gerente, los reportes y la pestaña de carga de SST. Los requerimientos RF-SST-22 y RF-SST-23 quedan construidos y en producción; falta ajustar la plantilla de carga al libro real del cliente.

**Resumen:** (1) la ficha del trabajador incluye sus afiliaciones y datos de seguridad social; (2) el ausentismo (incapacidades y licencias) se registra con sus validaciones y se liquida quién paga cada día y cuánto, para pasarlo a la nómina que se lleva fuera del sistema; (3) la gestión de SST cubre la entrega de EPP, el plan de trabajo anual y el plan de capacitación con su asistencia; (4) un contratista externo de SST usa el sistema con un rol que solo ve este módulo.

**Fases de entrega.** Son propias de CC-03 y no alteran el reparto de las etapas 1, 2 y 3. Cada fase queda usable en producción.

| Fase | Contenido | Requerimientos |
|---|---|---|
| A. Base | Parámetros legales por año, catálogos, ficha ampliada del trabajador con afiliaciones, rol Contratista SST, permisos y autorización de datos de salud | RF-CFG-13, RF-CFG-14, RF-PER-17, RF-PER-18, RF-USR-10, RF-USR-11, RNF-LEG-03, RNF-SEG-08 |
| B. Gestión SST | Entrega de EPP, plan de trabajo anual, plan de capacitación con asistencia, evidencias adjuntas y alertas por correo | RF-SST-12 a RF-SST-21 |
| C. Ausentismo | Registro de incapacidades y licencias, liquidación por pagador, resumen mensual y novedades hacia la nómina | RF-SST-01 a RF-SST-11 |
| D. Cierre | Reportes en pantalla, PDF y Excel, carga inicial desde Excel, pruebas, manual y despliegue | RF-SST-22, RF-SST-23 |

**Requerimientos funcionales**

| ID | Requerimiento | Prioridad | Fase |
|---|---|---|---|
| RF-CFG-13 | El gerente administra los parámetros legales con histórico por año (salario mínimo, auxilio de transporte, porcentajes de pago de incapacidades, límites de días de cada tramo y días base del mes). Cada liquidación guarda los valores que usó y no cambia si el parámetro se actualiza después | Debe | A |
| RF-CFG-14 | El gerente administra los catálogos de EPS, fondos de pensión y de cesantías, ARL (con clase de riesgo y tasa), cajas de compensación, tipos de ausentismo (con su regla de liquidación) y códigos CIE-10; todo campo de lista es un catálogo, no texto libre | Debe | A |
| RF-PER-17 | Ampliar la ficha del trabajador con tipo de documento, nombres y apellidos, fecha de nacimiento, sexo, área, celular y fecha de retiro | Debe | A |
| RF-PER-18 | Calcular el auxilio de transporte según el salario y la tasa de ARL según la clase de riesgo, con los parámetros y catálogos vigentes | Debería | A |
| RF-USR-10 | Existe el rol de sistema Contratista SST, que solo accede al módulo SST y a la ficha básica del trabajador; no ve ventas, cartera, finanzas, nómina ni configuración | Debe | A |
| RF-USR-11 | Permisos separados para ver diagnósticos y para ver valores liquidados de ausentismo. Por defecto, los diagnósticos los ven el Gerente y el Contratista SST, y los valores el Gerente y el Administrador | Debe | A |
| RF-SST-01 | Registrar ausentismo por trabajador con tipo (enfermedad general, accidente de trabajo, enfermedad laboral, licencia de maternidad o paternidad, luto, calamidad, permiso remunerado, licencia no remunerada, ausencia injustificada), fechas de inicio y fin, número de incapacidad o certificado, si es prórroga, código CIE-10 y observaciones | Debe | C |
| RF-SST-02 | Validar que la fecha de fin no sea anterior a la de inicio, que el CIE-10 sea obligatorio en las incapacidades y que no haya ausentismos traslapados para el mismo trabajador | Debe | C |
| RF-SST-03 | Calcular los días, el mes y el año, y guardar como foto del momento los datos del trabajador (cargo, EPS, ARL y salario) | Debe | C |
| RF-SST-04 | Liquidar la incapacidad por enfermedad general por tramos (días 1 y 2 a cargo del empleador, 3 a 90 de la EPS, 91 a 180 de la EPS, desde el 181 de la AFP) con los porcentajes de los parámetros, sin que el valor diario baje de SMMLV/30 y respetando los días acumulados previos en las prórrogas | Debe | C |
| RF-SST-05 | Liquidar las incapacidades de origen laboral (a cargo de la ARL desde el día siguiente al evento; el día del evento se paga como laborado) y las licencias según su regla: maternidad y paternidad a cargo de la EPS; luto, calamidad y permisos remunerados a cargo del empleador; licencia no remunerada y ausencia injustificada con descuento | Debe | C |
| RF-SST-06 | Cuando un ausentismo cruza de mes, distribuir sus días y valores en cada período | Debe | C |
| RF-SST-07 | Permitir como base de liquidación el IBC del mes anterior al inicio (o el promedio si el salario es variable) en lugar del salario base dividido entre 30, según se configure | Debería | C |
| RF-SST-08 | Corregir manualmente una liquidación con motivo obligatorio, conservando en la auditoría el valor calculado y el corregido | Debe | C |
| RF-SST-09 | Seguir el recobro de cada incapacidad a la EPS, ARL o AFP que la reconoce (pendiente, radicada, pagada o rechazada), con valor y fecha; el sistema no transmite nada a esas entidades | Debería | C |
| RF-SST-10 | Resumen mensual del año con número de registros, días totales y por tipo, valores por pagador, descuentos, trabajadores activos y porcentaje de ausentismo | Debe | C |
| RF-SST-11 | Entregar a la nómina las novedades de ausentismo del período (documento, tipo, días y valores) en un Excel, y proponerlas como novedad de incapacidad al registrar el pago, que el usuario confirma | Debería | C |
| RF-SST-12 | Administrar el catálogo de elementos de protección personal (EPP) con su vida útil en días | Debe | B |
| RF-SST-13 | Registrar la entrega de EPP a un trabajador: fecha, elemento, cantidad, talla o referencia, motivo, quién entrega, si firmó el recibido y el acta firmada adjunta | Debe | B |
| RF-SST-14 | Calcular la próxima reposición de cada EPP con su vida útil y alertar en el panel y por correo los que están por reponer o vencidos | Debe | B |
| RF-SST-15 | Plan de trabajo anual (ciclo PHVA) con actividad, estándar o componente de la Resolución 0312, meta o indicador, responsable y su correo, fechas, recursos, presupuesto, estado, porcentaje de avance y evidencia adjunta | Debe | B |
| RF-SST-16 | Mostrar el cronograma mensual del plan a partir de las fechas y alertar en el panel y por correo al responsable las actividades próximas o vencidas | Debe | B |
| RF-SST-17 | Copiar el plan de un año como borrador del siguiente | Podría | B |
| RF-SST-18 | Plan de capacitación con tema, objetivo, a quién se dirige, modalidad, horas, fecha programada y de ejecución, facilitador y su correo, estado, evaluación de eficacia y evidencia adjunta | Debe | B |
| RF-SST-19 | Registrar la asistencia a cada capacitación (trabajador, si firmó y calificación) y calcular los asistentes reales y el porcentaje de cobertura frente a los programados | Debe | B |
| RF-SST-20 | Alertar al responsable, por correo y en el panel, las capacitaciones próximas o vencidas | Debería | B |
| RF-SST-21 | Adjuntar certificados de incapacidad, actas de entrega de EPP, listados de asistencia y evidencias de actividades; se descargan solo con sesión válida y permiso sobre el registro | Debe | B |
| RF-SST-22 | Reportes en pantalla, PDF y Excel: ausentismo (resumen y detalle), EPP entregados y por reponer, plan de trabajo con su avance y capacitaciones con su cobertura | Debe | D |
| RF-SST-23 | Cargar desde Excel los trabajadores, ausentismos, entregas de EPP y asistencias históricas, con prueba previa y confirmación como en RF-MIG-02 y RF-MIG-03 | Debería | D |

**Requerimientos no funcionales**

| ID | Requerimiento | Criterio de verificación |
|---|---|---|
| RNF-LEG-03 | Los diagnósticos y demás datos de salud se tratan como datos sensibles (Ley 1581 de 2012): se registra la autorización del trabajador, solo los ven los roles con permiso y cada consulta o exportación de diagnósticos queda en auditoría | Autorización registrada por trabajador; consulta de un diagnóstico visible en la auditoría |
| RNF-SEG-08 | Un rol sin permiso sobre los diagnósticos o los valores de ausentismo no los obtiene por ningún medio: pantalla, servicio, reportes, Excel, PDF ni avisos por correo | Prueba con Administrador (sin diagnósticos), Contratista SST (sin valores) y Consulta (sin ninguno) |

**Decisiones del desarrollador sobre el alcance:**
- La liquidación de ausentismo es una **liquidación de apoyo**: calcula quién paga cada día y cuánto, y entrega el resultado a la nómina que la empresa lleva fuera del sistema. **No se incluyen** la liquidación de la nómina, la PILA, las prestaciones ni la nómina electrónica, y el sistema no transmite información a EPS, ARL ni AFP.
- Los valores legales del año y las normas los entrega la empresa en su libro; son **parámetros editables, no constantes en el código**, y deben ser validados por el asesor laboral de la empresa antes de usarse. El desarrollador no certifica cumplimiento normativo.
- La base de liquidación del prototipo es el salario base dividido entre 30; el libro indica que el sistema final debe usar el IBC (RF-SST-07), por eso se deja configurable y se confirma con el asesor.
- RF-PER-04 y RF-PER-05 (Etapa 3) se construyen en la Fase A porque el módulo los necesita; no cambian.
- **No se incluyen** elementos que el libro no trae: exámenes médicos ocupacionales, investigación de accidentes e incidentes, matriz de identificación de peligros, reporte de accidentes a la ARL, indicadores de accidentalidad y la autoevaluación de estándares mínimos con puntaje. Se cotizan aparte si la empresa los necesita.
- Los responsables de actividades y capacitaciones pueden ser personas sin usuario en el sistema: reciben solo los avisos por correo, nunca con diagnósticos ni valores.
- Los registros no se borran: se anulan o se cierran y quedan en el historial.

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Cotización: si este cambio se cobra como adicional al presupuesto de $10.000.000 | CC-03 completo |
| Validación del asesor laboral de las reglas de liquidación, los porcentajes y los valores de 2026 del libro | RF-CFG-13, RF-SST-04 a RF-SST-06 |
| Si la base de liquidación es el IBC del mes anterior o el salario base dividido entre 30, y si el IBC se digita o sale del último pago de nómina | RF-SST-07 |
| Texto de autorización para el tratamiento de datos de salud de los trabajadores (concepto de la abogada) | RNF-LEG-03 |
| Quién registra las incapacidades (propuesta: el Administrador) y si el contratista de SST solo consulta o también registra ausentismo | RF-USR-10, RF-USR-11 |
| Si el valor a cargo del empleador debe proponerse como novedad en la nómina o solo entregarse en Excel | RF-SST-11 |
| Cuántos códigos CIE-10 se cargan: el listado oficial completo o los más usados | RF-CFG-14 |
| Clases de riesgo y tasas de ARL que aplican a los trabajadores de Balder | RF-CFG-14, RF-PER-18 |
| Cantidad de trabajadores a cubrir (el libro prevé unos 200) y si hay registros reales para cargar | RF-SST-23 |
| Tiempo que la empresa debe conservar estos registros, según su asesor de SST | RF-SST-21 |

### CC-04 · 9 de noviembre de 2026 · Cuota inicial libre en la venta financiada

**Origen.** Pedido de Víctor tras las primeras pruebas con el sistema en producción: la cuota inicial no siempre es el 30 %; el valor lo acuerdan el cliente y la empresa y el resto se reparte en cuotas mensuales.

**Cambio.**
- RF-VEN-03 (cuota inicial en porcentaje o en valor): la pantalla de venta pide ahora la cuota inicial en **pesos**, con el porcentaje configurado como **valor sugerido** (botón "Usar la sugerida") y el porcentaje real que resulta como dato informativo. El servidor sigue aceptando valor o porcentaje.
- RF-VEN-04 (plan de cuotas): sin cambio; el saldo después de la cuota inicial se reparte en cuotas mensuales iguales y la última absorbe el residuo del redondeo.
- RF-VEN-05 (excepciones): **una cuota inicial menor a la sugerida deja de ser excepción**: no pide motivo ni autorización del gerente y la venta nace activa; la pantalla solo avisa. El **plazo mayor al máximo** sigue exigiendo motivo y autorización del gerente.
- RF-CFG (parámetros): el porcentaje de cuota inicial de Configuración pasa a llamarse "Cuota inicial sugerida (%)".

**No cambia.** Las ventas ya registradas ni sus excepciones; la carga desde Excel; el plazo máximo; el interés de financiación.

**Alcance y costo.** Ajuste pequeño de reglas y pantalla (sin migración); se asume dentro del presupuesto.

### CC-05 · 10 de noviembre de 2026 · Nómina por obra y quincena (pago por día)

**Origen.** Libro real de liquidación de la empresa y respuestas del administrador (10/11/2026). La empresa liquida por **obra y quincena**: una lista de trabajadores por obra, con días trabajados (admite medios días), valor del día, horas extra y un valor de hora extra digitado. Un trabajador puede trabajar en varias obras en la misma quincena y recibe **un pago por obra**. El módulo de nómina vigente liquida un salario mensual con novedades en pesos y no tiene obra, días ni horas extra, por lo que no sirve para esta operación.

**Relación con requerimientos existentes.** RF-PER-03 (asignar trabajadores a proyectos), RF-PER-09 (el pago crea el egreso de nómina del proyecto) y RF-PER-10 (costo de mano de obra por proyecto y período) ya eran "Debe" de la Etapa 3, no estaban construidos y **siguen vigentes**: este cambio los construye. Cada pago nuevo lleva su proyecto, de donde sale el costo por obra.

**Nuevos requerimientos funcionales (6).**

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-PER-19 | Mantener un catálogo de cargos de nómina (auxiliar, práctico, maestro, oficial, SISO, ingeniero, administrativo y los que la empresa defina) con un valor día sugerido, editable, que se desactiva y no se borra; lo administran el gerente y el administrador, que es quien liquida la nómina | Debe | 3 |
| RF-PER-20 | Guardar en el trabajador su valor día vigente (precargado desde su cargo y ajustable, porque cambia con el tiempo y no depende de la obra) y sus datos de pago (banco, tipo y número de cuenta); cada pago conserva una foto del valor con que se liquidó | Debe | 3 |
| RF-PER-21 | Liquidar la quincena por obra: un pago por trabajador, obra y período con días (enteros o medios días), horas extra con la tarifa digitada, devengado (costo de la obra) y neto pagado, en pesos enteros | Debe | 3 |
| RF-PER-22 | Registrar el anticipo como novedad que resta del pago, igual que el descuento | Debe | 3 |
| RF-PER-23 | Impedir un pago repetido del mismo trabajador en la misma obra y período, y avisar cuando los días de un trabajador en un período superen los días del período | Debería | 3 |
| RF-PER-24 | Cargar desde Excel los trabajadores con su valor día y sus datos de pago (hoja Trabajadores del libro de SST, columnas opcionales Valor día, Banco, Tipo de cuenta y Número de cuenta; N1.7, hecho el 11/11/2026) y el historial de nómina desde septiembre de 2026 con un conversor que corre en el equipo del desarrollador y no imprime datos personales | Debería | 3 |

**Reglas de negocio.**
- El valor día del cargo es solo una sugerencia; el valor del pago es el del trabajador en ese momento y queda como foto.
- El costo que se carga a la obra es el devengado (días más horas extra); descuentos y anticipos reducen lo pagado, no el costo de la obra.
- Los valores se redondean al peso más cercano (la mitad hacia arriba). Topes de digitación: 31 días y 300 horas extra por pago.
- Los pagos anteriores a este cambio no se modifican: los campos nuevos son opcionales.
- Los datos bancarios del trabajador los ve solo quien tiene permiso de nómina, nunca el contratista de SST.
- **Costo por obra (RF-PER-09 y RF-PER-10).** El consolidado y las finanzas de cada obra cuentan la nómina a su costo (lo devengado), por obra; el informe del proyecto y el reporte de egresos también. La caja y el cierre de caja cuentan lo pagado, que es lo que sale de caja. El reporte "Costo de mano de obra por obra y quincena" (permiso `nomina.ver`, solo con alcance total) muestra el costo, lo descontado y lo pagado por obra, por obra y quincena y por trabajador, en pantalla, PDF y Excel. Quien está limitado a proyectos suma la nómina de los suyos, sin ver a quién se le pagó. Los pagos anteriores a CC-05 no tienen obra: aparecen como "General (sin proyecto)" y cuestan lo pagado.
- El gerente y el administrador comparten el control de los cargos y sus valores día con el permiso de nómina (`nomina.gestionar`), desde Nómina → Cargos y valor día; Configuración sigue siendo solo del gerente. Cada cambio queda en la auditoría.

**No se incluye.** Recibo de nómina en PDF (RF-PER-08), préstamos a trabajadores (CC-01), liquidación de prestaciones y seguridad social, y la nómina electrónica.

**Fases.** N1.1 esquema y cálculo (hecho el 10/11/2026), N1.2 servicio y API (hecho el 10/11/2026), N1.3 cargos y ficha del trabajador (hecho el 10/11/2026), N1.4 pantalla de liquidación quincenal (hecho el 11/11/2026), N1.5 costo por proyecto en Finanzas, Flujo y Reportes (hecho el 11/11/2026), N1.6 verificación y despliegue (hecho y DESPLEGADO a producción el 11/11/2026), N2 conversor y carga del historial.

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Cotización: si este cambio se cobra como adicional al presupuesto de $10.000.000 o va dentro de la Etapa 3 | CC-05 completo |
| Catálogo final de cargos (¿topógrafo?) y si ingeniero, administrativo y SISO también se pagan por día | RF-PER-19 |
| Tipo de proyecto de las obras (hoy solo Remodelación encaja) y cuáles se crean: las de la quincena del 1 al 15 de octubre de 2026 | RF-PER-03, RF-PER-21 |
| Fecha y medio de pago de las quincenas del historial (el libro no los trae) | RF-PER-24 |
| Cómo se maneja hoy el anticipo entregado antes de la quincena: el costo de la obra cuenta lo devengado completo, así que un anticipo que ya se registró como egreso aparte no debe contarse una segunda vez; y la caja solo ve lo pagado en la quincena, no el anticipo entregado antes | RF-PER-09, RF-PER-22 |
| Si los trabajadores ya se cargaron por el módulo de SST o los crea el conversor | RF-PER-24 |

### CC-06 · 11 de noviembre de 2026 · Rol Soporte técnico (solo lectura)

**Origen.** El desarrollador entraba al sistema con el usuario del gerente, de modo que sus acciones quedaban en la auditoría a nombre del gerente y su cuenta podía mover dinero, usuarios y configuración sin necesitarlo. Se pide un rol propio para revisar todos los módulos sin poder cambiar nada.

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-USR-12 | Existe el rol de sistema Soporte técnico: ve todos los módulos de consulta (proyectos, clientes, ventas, abonos, cartera, caja, finanzas, nómina, panel, configuración, auditoría, comisiones, reportes, notificaciones y SST con valores liquidados) y no tiene ningún permiso de acción; no gestiona usuarios ni ve diagnósticos de incapacidades (datos de salud) | Debe | 1 |

**Reglas de negocio.**
- Solo lectura: ninguna ruta que registre, cambie, anule, cargue, envíe o exporte todos los datos queda abierta a este rol. Una prueba automática recorre los controladores y falla si una ruta de escritura queda protegida solo por permisos de consulta.
- La lista de permisos del rol es explícita: un permiso nuevo no entra solo al rol.
- Sin límite por proyecto (alcance total). Exporta reportes (PDF y Excel), y esa exportación queda en la auditoría; no tiene la exportación completa de datos.
- La cuenta la crea el gerente desde Usuarios, a nombre y correo del desarrollador, de modo que cada acción queda a su nombre.
- **Excepciones a otros requerimientos (por decisión del desarrollador):** este rol consulta la auditoría (RF-AUD-02, que la daba solo al gerente) y ve los valores liquidados de ausentismo (RF-USR-11, que los daba por defecto al gerente y al administrador). No cambia lo que ve ningún otro rol.
- Los datos bancarios de los trabajadores (`nomina.ver`) los ve este rol; ocultarlos exigiría un permiso nuevo y no se construyó. Las pruebas de desarrollo se hacen con la base de demostración.

### CC-07 · 12 de noviembre de 2026 · Acuerdos de pago por venta (pausa de avisos y de interés de mora)

**Origen.** Algunos clientes tienen arreglos de palabra con la empresa (por ejemplo, pagar algunas cuotas al final) y el sistema les enviaba los mismos recordatorios y avisos de mora que a todos. El cliente pidió un mecanismo para respetar el acuerdo y poder dejar fuera de los avisos a una venta o a varias. Decisiones del 12/11/2026: el acuerdo es **por venta**, lo manejan el **gerente y el administrador**, **no se cobra interés de mora mientras dure** y **entra dentro del presupuesto** (sin cotización adicional).

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-CAR-07 | Registrar un acuerdo de pago en una venta financiada activa, con motivo obligatorio, fecha de inicio, fecha final opcional y su historial; se finaliza (no se borra) y solo lo manejan el gerente y el administrador (permiso `acuerdos.gestionar`), con auditoría de quién, cuándo y qué | Debe | 2 |
| RF-NOT-08 | Mientras una venta tenga un acuerdo de pago vigente, no se envían los recordatorios ni los avisos de mora automáticos de esa venta (las demás ventas del cliente siguen igual); el botón de WhatsApp pide confirmar antes de avisar | Debe | 2 |
| RF-CAR-08 | Mientras el acuerdo esté vigente no se causa interés de mora; la deuda, los días de atraso y el semáforo siguen siendo reales, y al terminar el acuerdo el interés vuelve a contarse solo desde ese día, sin efecto retroactivo | Debe | 2 |

**Reglas de negocio.**
- El último día previsto cuenta como parte del acuerdo: al día siguiente se reanudan los avisos y el interés. Si se finaliza a mano, se reanuda ese mismo día.
- Una venta no puede tener dos acuerdos que se monten en las mismas fechas.
- La pausa y el interés en cero se ven en Cartera, el panel, la ficha del cliente, el estado de cuenta, el detalle de la venta y los reportes de cartera por edades e informe del proyecto. La venta lleva la etiqueta "Acuerdo vigente" con su motivo.
- El recibo de un abono sigue enviándose: es una confirmación, no un aviso de cobro.
- Un acuerdo se guarda con su historial; la base de datos impide borrarlo o cambiarle el motivo, el inicio o la fecha final.
- Un acuerdo no cambia lo que se debe ni cuándo vence cada cuota: solo pausa los avisos y el interés.

**No se incluye.** Acuerdos por cliente (se hacen venta por venta; una acción masiva queda pendiente), cambiar el plan de cuotas o su fecha de vencimiento por el acuerdo, y adjuntar el documento del acuerdo (solo el motivo escrito).

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Si al terminar un acuerdo las cuotas que se dejaron "para el final" deben moverse de fecha (hoy siguen con su fecha original y quedan en mora real mientras no se paguen) | RF-CAR-07, RF-CAR-08 |
| Si conviene pausar varias ventas a la vez desde Cartera (acción masiva) | RF-CAR-07 |

### CC-08 · 12 de noviembre de 2026 · Plan de pagos a la medida del contrato

**Origen.** Los contratos de la empresa no siguen un solo patrón. Ejemplos: (1) valor total $55.000.000; separación de $7.000.000 al “pisar el negocio”; saldo de la cuota inicial de $9.500.000 hasta el 28 de diciembre de 2026; y 12 cuotas mensuales de $3.208.333 a partir de febrero de 2027, los 5 de cada mes. El sistema asumía que la primera cuota vence un mes después de la fecha de venta, así que las cuotas quedaban con fechas distintas a las del contrato y los clientes recibían recordatorios y avisos de mora que no correspondían. (2) Valor total $54.000.000, cuota inicial de $16.200.000 y dos cuotas de $18.900.000 el 15/08/2026 y el 15/12/2026 (cuotas separadas por más de un mes; ampliación del 12/11/2026, RF-VEN-15). (3) Ventas ya registradas cuyo plan de cuotas iguales no coincide con el contrato: hay que poder cambiar el valor de las cuotas que faltan (ampliación del 13/11/2026, RF-VEN-16). (4) Un contrato de 14 cuotas mensuales de $2.000.000 se registró con 11 cuotas, y el cliente recibía avisos por valores mayores a lo pactado: hay que poder ampliar el plazo de una venta ya registrada (ampliación del 20/11/2026, RF-VEN-17). Decisión del 12/11/2026: **entra dentro del presupuesto** (sin cotización adicional).

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-VEN-11 | Registrar una venta financiada con la **fecha de la primera cuota** fijada por el contrato; las demás cuotas caen el mismo día de cada mes siguiente (el último día del mes si el mes no tiene ese día) | Debe | 2 |
| RF-VEN-12 | Al registrar la venta, indicar **cuánto se recibió de la cuota inicial** (por ejemplo, la separación): el abono y su recibo son por ese valor, y el resto queda como saldo de la cuota inicial hasta su fecha límite | Debe | 2 |
| RF-VEN-13 | Mostrar, antes de guardar, la **vista previa del plan de pagos** (cuota inicial, saldo y cada cuota con su fecha y valor), calculada con la misma regla que se usa al guardar | Debería | 2 |
| RF-VEN-14 | **Ajustar las fechas del plan** de una venta ya registrada (fecha límite de la cuota inicial y fecha de la primera cuota pendiente), con vista previa, motivo obligatorio y auditoría de las fechas anteriores y nuevas; lo hacen el gerente y el administrador (permiso `ventas.ajustar_plan`) | Debe | 2 |
| RF-VEN-15 | Poner la **fecha de cada cuota una por una** (al registrar la venta y al ajustar el plan de una venta ya registrada), para contratos cuyas cuotas no caen en meses consecutivos (por ejemplo, el 15 de agosto y el 15 de diciembre); las fechas van en orden y los valores no cambian | Debe | 2 |
| RF-VEN-16 | **Ajustar el valor de las cuotas pendientes** de una venta ya registrada (cuota inicial y cuotas que faltan por pagar), con el **total de la venta fijo**: lo que baja una cuota sube en otra; con vista previa, motivo obligatorio y auditoría de los valores anteriores y nuevos; mismo permiso `ventas.ajustar_plan` (gerente y administrador). Se puede combinar con el cambio de fechas en un mismo ajuste | Debe | 2 |
| RF-VEN-17 | **Ampliar el plazo** de una venta ya registrada agregando cuotas mensuales al final, con el total de la venta fijo: se indica cuántas cuotas debe tener el plan en total, las cuotas que ya existen (pagadas o no) se conservan, el saldo que falta se reparte entre las que quedan (en partes iguales o con valores editados) y las fechas de las nuevas siguen mes a mes o se fijan una por una; con vista previa, motivo obligatorio y auditoría. Lo hacen el gerente y el administrador (`ventas.ajustar_plan`); pasar del plazo máximo configurado exige un permiso propio (`ventas.exceder_plazo`): el gerente lo tiene y el administrador lo tiene de forma **temporal** durante la migración de las ventas desde Excel (decisión del 20/11/2026), hasta que el gerente decida quitárselo | Debe | 2 |

**Reglas de negocio.**
- Con las fechas una por una, cada cuota toma la fecha elegida (puede haber dos el mismo día), en la cantidad exacta de cuotas, en orden y ninguna antes de la fecha de la venta; no se combina con la fecha de la primera cuota. Se guardan en la venta (`Venta.fechasCuotas`) porque una venta con excepción crea su plan al aprobarse. Al ajustar una venta ya registrada, el plan resultante (contando las cuotas ya pagadas como están) también debe seguir en orden.
- Solo cambian **fechas o valores** de cuotas que todavía no están pagadas. Lo ya pagado y el total de la venta no se modifican.
- Valores (RF-VEN-16): la suma de todas las cuotas del plan debe seguir igual (el sistema indica cuánto falta o sobra por distribuir y no deja guardar hasta que cuadre); cada valor es un número entero de pesos mayor a cero; una cuota pagada no cambia; una cuota con pagos parciales no puede quedar por debajo de lo ya pagado (si queda justo en lo pagado, pasa a pagada); el número de cuotas no cambia; si cambia la cuota inicial, se actualiza también la cuota inicial de la venta. La pantalla ofrece "repartir lo que falta en partes iguales". No requiere migración.
- La primera cuota no puede ser anterior a la fecha de la venta. Al ajustar una venta, una fecha no puede quedar antes de la de una cuota anterior ya pagada, y una cuota inicial ya pagada no se reprograma.
- A las cuotas que cambian de fecha se les libera el recordatorio, para que el cliente reciba el de su nueva fecha.
- Se redondea como siempre: cuotas en pesos enteros y la última absorbe el residuo (en el ejemplo, 11 cuotas de $3.208.333 y la última de $3.208.337).
- Ampliar el plazo (RF-VEN-17): el número total de cuotas debe ser MAYOR al actual; se agregan las cuotas del final (nunca se borran ni se renumeran las existentes) y hay que enviar el valor de cada cuota nueva, con la misma regla de total fijo; las fechas de las nuevas caen el mismo día de cada mes siguiendo la serie del plan (o un mes después de la anterior si la serie la dejaría antes), y no pueden ser anteriores a la cuota que las precede; el "financiada en N cuotas" de la venta se actualiza. No requiere migración. Pasar del plazo máximo configurado es una excepción, igual que al registrar la venta, y exige el permiso `ventas.exceder_plazo`. Ese permiso NO es el de aprobar o rechazar ventas con excepción (`ventas.autorizar`, solo del gerente). Cada ajuste que supera el máximo queda en la auditoría marcado como tal ("supera el plazo máximo de N cuotas") con el máximo vigente. Quitárselo al administrador es una línea en `auth/permisos.ts` y un despliegue.
- Solo una venta activa y financiada se ajusta. La vista previa no guarda nada.
- Para los clientes ya registrados con fechas equivocadas, el ajuste corrige Cartera (las cuotas dejan de verse vencidas) y los avisos; mientras tanto se puede usar un acuerdo de pago (CC-07).

**No se incluye.** Cambiar el total de la venta ni reducir el número de cuotas de una venta ya registrada (una cuota con avisos enviados no se puede borrar sin perder su historial), ni convertir automáticamente en pago de la cuota inicial el valor que figura en una separación de lote (hoy se registra como lo recibido al vender).

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Cuántos contratos más se salen de “cuota inicial y cuotas mensuales iguales” (valores distintos por cuota, abonos extraordinarios, etc.), para decidir si hace falta el plan irregular fila por fila | RF-VEN-11 a 15 |
| Cómo registran hoy los $7.000.000 de una separación en el sistema (por ejemplo, como ingreso general), para evitar contarlos dos veces al registrarlos como abono de la cuota inicial | RF-VEN-12 |

### CC-09 · 13 de noviembre de 2026 · Registrar trabajadores y corregir liquidaciones desde la nómina

**Origen.** Observaciones del cliente al usar la liquidación de quincena: (1) cuando falta un trabajador en la lista hay que salir de la liquidación a la pantalla "Nuevo trabajador" y volver a empezar; (2) una liquidación ya guardada no se puede editar si algo salió mal (días mal digitados, un valor día, un anticipo). Decisión del 13/11/2026: **entra dentro del presupuesto** (sin cotización adicional), sin migración.

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-PER-25 | **Registrar un trabajador nuevo sin salir de "Liquidar quincena"**: la misma ficha del alta normal en una ventana dentro de la liquidación; al guardarlo entra a la liquidación y lo ya digitado no se pierde | Debe | 2 |
| RF-PER-26 | **Corregir un pago de nómina ya liquidado por obra** (días, valor día, horas extra, anticipo, descuento y demás novedades, observaciones, fecha, medio y cuenta de pago), con motivo obligatorio, recálculo con la misma fórmula, revisión del cierre de caja y auditoría de lo anterior y lo nuevo; con una pantalla de **Liquidaciones** (una por obra y quincena, con sus totales) y desde ella el acceso a corregir cada pago y a agregar a quien faltó. Lo hacen el gerente y el administrador (`nomina.gestionar`); lo ven quienes tienen `nomina.ver` | Debe | 2 |
| RF-PER-27 | **Consolidado por trabajador** en el reporte de costo de mano de obra: un renglón por trabajador con sus pagos de todas las obras en el período (obras, número de pagos, días, devengado, anticipos y descuentos, pagado), con una columna **Revisar** que marca quién tiene más días de los que tiene su período o dos pagos de la misma obra con períodos que se cruzan, como señal de una posible doble liquidación; en pantalla, PDF y Excel (`nomina.ver`, solo alcance total) | Debe | 2 |

**Reglas de negocio.**
- Solo se corrigen pagos liquidados por obra (con días); un pago anterior a CC-05 no se corrige aquí. No cambian el trabajador, la obra ni el período del pago.
- Lo que no se envía no cambia; si se envían novedades, **reemplazan** las del pago (lo anterior queda en la auditoría). El pago no puede quedar negativo ni sin cambios.
- No se corrige un pago cuya fecha de pago —la actual o la nueva— cae en un cierre de caja cerrado o aprobado, ni uno de una obra finalizada. Se avisa (sin impedir guardar) si los días del trabajador en varias obras superan los del período.
- Las finanzas de la obra, el costo por obra, el flujo de caja y el reporte de egresos leen los pagos, así que muestran lo corregido sin más pasos.
- Un trabajador que faltó se agrega con "Liquidar quincena" sobre la misma obra y quincena (el sistema solo impide repetir al mismo trabajador en un período IDÉNTICO: dos pagos de la misma obra con fechas distintas que se cruzan no se bloquean todavía, pero el consolidado por trabajador (RF-PER-27) los marca para revisar).

**No se incluye.** Anular un pago o quitar a un trabajador incluido por error, ni mover una liquidación a otro período u obra: hoy no existe anulación de pagos de nómina. Es el siguiente paso si el cliente lo necesita (exigiría una migración aditiva con estado, motivo y quién lo anuló, y que caja, finanzas y reportes ignoren los anulados). Mientras tanto, una fecha en un cierre cerrado no admite corrección.

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Si hace falta anular pagos de nómina (trabajador incluido por error, quincena u obra equivocada) y quién puede hacerlo | RF-PER-26 |
| Si el administrador puede corregir pagos de una obra finalizada o de días ya cerrados en caja (hoy no, en ninguno de los dos casos) | RF-PER-26 |

### CC-10 · 1 de diciembre de 2026 · Otros pagos en la nómina: prima de servicios, bonificaciones y otros

**Origen.** Pregunta del desarrollador al acercarse la prima de Navidad (20 de diciembre): ¿el sistema de nómina puede liquidar la prima de mitad de año o la navideña junto con la nómina? Hoy solo paga días por valor día, horas extra y resta anticipos y descuentos. Se aprobó el **paso 1**: registrar los otros pagos con el valor que digita quien liquida. El **paso 2** (una calculadora de prima a partir de los días trabajados en el semestre) NO se construye todavía: queda pendiente de que el cliente y su asesor laboral confirmen la fórmula.

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-PER-28 | **Otros pagos en la liquidación de nómina**: por trabajador, una o varias líneas con tipo (prima de servicios, bonificación u otro pago), valor en pesos enteros digitado y descripción (obligatoria en "otro pago"). Suman al **devengado** (costo de la obra) y a lo **pagado**; quedan en la ficha del trabajador y se ven en el consolidado y en los reportes de mano de obra con su nombre; se auditan y se pueden corregir. Se pagan junto con la quincena o **aparte** (un pago con cero días y solo otros pagos, en el período que se elija) | Debe | 2 |

**Reglas de negocio.**
- El sistema **no calcula** la prima ni ninguna prestación: suma el valor que se digita. La liquidación legal de prestaciones sigue fuera del alcance (ver "Fuera del alcance"); el valor lo define el cliente con su contador o asesor laboral.
- Un pago con días mayores a cero sigue exigiendo el valor día. Un pago con **cero días** solo se acepta si trae al menos un otro pago, y no necesita valor día (el pago guarda el de la ficha o cero). Sin otros pagos, los días siguen siendo obligatorios.
- Los otros pagos suman al devengado y a lo pagado; el anticipo y el descuento restan solo de lo pagado. El costo de la obra, sus finanzas, el flujo de caja y el cierre de caja leen los pagos como siempre, así que reflejan la prima sin más pasos.
- Se guardan como novedades del pago (tipos nuevos `PRIMA_SERVICIOS`, `BONIFICACION`, `OTRO_PAGO`) y su suma queda en `PagoNomina.valorOtrosPagos` (migración aditiva `20261201060327_otros_pagos_nomina`; los pagos anteriores quedan en blanco = cero).
- Corregir un pago permite cambiar los otros pagos: si se envían, reemplazan SOLO los otros pagos (el anticipo y los descuentos se conservan, y al revés). La auditoría deja el valor anterior y el nuevo con el motivo.
- Un pago "aparte" no cuenta días del calendario: no dispara las alertas de días de más ni de períodos que se cruzan del consolidado por trabajador (RF-PER-27). Un mismo trabajador y obra no admite dos pagos en un período idéntico, así que la prima "aparte" se liquida en un período distinto al de la quincena (por ejemplo el mes de la prima; el período no puede pasar de 31 días).
- Reportes de mano de obra: columna "Otros pagos" en las secciones por obra, consolidado por trabajador y detalle, y una sección propia "Otros pagos (prima, bonificaciones)" con cada línea por nombre (aparece solo cuando hay alguno en el período).

**No se incluye.** Calcular la prima (paso 2), cesantías, intereses de cesantías, vacaciones ni otras prestaciones; certificado o desprendible de pago al trabajador; anular un otro pago (se corrige a cero o se quita al corregir el pago); reparto automático de una prima entre varias obras (se liquida en cada obra con su valor).

**Presupuesto.** Se tomó como dentro del presupuesto (aprobado por el desarrollador el 1/12/2026); a confirmar con el cliente.

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Fórmula de la prima de servicios que usa la empresa (promedio del salario del semestre, días trabajados, base de liquidación) y si quiere que el sistema la calcule (paso 2), validada por su asesor laboral | RF-PER-28 |
| En qué obra se carga la prima cuando el trabajador estuvo en varias durante el semestre (hoy se digita en la obra elegida) | RF-PER-28 |
| Si la prima se paga con el mismo medio y fecha de la quincena o por separado (hoy ambas formas son posibles) | RF-PER-28 |

### CC-11 · 14 de diciembre de 2026 · Fecha real de afiliación y más autonomía para el contratista SST

**Origen.** Mientras se actualizaban los trabajadores, el contratista SST y el equipo notaron que no se podía poner la **fecha exacta de afiliación** a EPS y ARL: la pantalla proponía la fecha de hoy y, al intentar registrar la misma entidad con otra fecha, el sistema respondía "El trabajador ya tiene esa afiliación vigente". Además, registrar, cerrar o cambiar afiliaciones exigía el permiso de nómina, que el contratista no tiene: no podía mantener esa información él mismo.

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-PER-30 | **Corregir la fecha de una afiliación ya registrada** (la fecha de inicio y, en una cerrada, también la de fin) sin cambiar de entidad, con motivo obligatorio y auditoría de las fechas de antes y de después. Registrar, cambiar de entidad, cerrar y corregir afiliaciones pasa a ser del módulo SST (`sst.gestionar`: gerente, administrador y contratista SST) | Debe | 2 |
| RF-PER-31 | **Corregir los datos personales y de contacto desde el módulo SST** (nombres, apellidos, fecha de nacimiento, sexo, cargo, área, celular, teléfono y correo), con la misma validación y auditoría de la edición de nómina. Nunca salario, valor día, cargo de nómina, banco, número de cuenta, fecha de ingreso, tipo de contrato ni documento: el servidor rechaza esos campos si llegan | Debe | 2 |

**Reglas de negocio.**
- Una fecha de inicio no puede ser anterior a la fecha de ingreso del trabajador ni cruzarse con otra afiliación del mismo tipo (el mensaje dice con cuál: se corrige primero esa). Una afiliación vigente no recibe fecha de fin por esta vía: para terminarla se usa Cerrar.
- No hay migración: las afiliaciones ya tenían las dos fechas. La corrección no borra nada y la acción queda en la auditoría como `TRABAJADOR_AFILIACION_CORREGIR`.
- No se agregan permisos al catálogo (siguen 46). Los datos de salud (`sst.diagnosticos_ver`) y los valores de ausentismo (`sst.valores_ver`) conservan sus restricciones; el contratista sigue sin ver ni subir contratos.
- Pantallas: botón **Corregir fecha** en cada afiliación vigente y **Corregir fechas** en el historial (ficha SST y ficha de nómina); botón **Corregir datos** en la ficha SST.

**No se incluye.** Crear trabajadores desde SST (el alta pide salario; para cargas masivas existe la carga desde Excel de SST, solo del gerente), editar fecha de ingreso o tipo de contrato desde SST (cambian qué afiliaciones se exigen y los cálculos de ausentismo; siguen en nómina), ver o subir contratos, y reacomodar automáticamente las fechas de las afiliaciones vecinas al corregir una.

**Presupuesto.** Se tomó como dentro del presupuesto (aprobado por el desarrollador el 14/12/2026); a confirmar con el cliente.

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Si el contratista SST debe poder registrar trabajadores nuevos (hoy no: el alta exige salario) | RF-PER-31 |
| Si el contratista SST debe poder corregir la fecha de ingreso y el tipo de contrato (hoy solo nómina) | RF-PER-31 |

### CC-12 · 14 de diciembre de 2026 · Anular y corregir documentos del trabajador

**Origen.** Mientras se actualizaban los trabajadores en producción se subió un documento equivocado y no había cómo quitarlo ni corregirlo.

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-PER-32 | **Anular y corregir documentos del trabajador**: un documento subido por error se **anula** con motivo obligatorio (no se borra: queda en una sección "Documentos anulados" con quién, cuándo y por qué, y ya no se puede abrir; su archivo se conserva en el almacenamiento). Se puede **corregir el tipo y la descripción** de un documento vigente; el archivo no se cambia (si el archivo es otro, se anula y se adjunta el correcto). Lo hace quien puede adjuntar ese tipo de documento (SST: certificados y autorizaciones; nómina o gerente: contrato y otros), y queda en la auditoría | Debe | 2 |

**Reglas de negocio.**
- Migración aditiva `20261214163052_documento_trabajador_anulacion`: tres columnas opcionales en el documento del trabajador (fecha, usuario y motivo de la anulación). Los documentos que ya existen quedan vigentes. La base impide borrar un documento, cambiar su archivo, modificar uno anulado y dejar una anulación incompleta.
- Un documento anulado no cuenta como certificado de afiliación ni en las alertas del módulo SST.
- Auditoría: `TRABAJADOR_DOCUMENTO_ANULAR` y `TRABAJADOR_DOCUMENTO_EDITAR` (antes y después). No se agregan permisos (siguen 46): las rutas usan `sst.gestionar` y el servicio exige poder manejar el tipo del documento.
- Pantallas: en Documentos, botones **Corregir datos** y **Anular** en cada documento vigente (ficha SST y ficha de nómina) y lista plegable de anulados.
- Se descartó (14/12/2026, decisión del desarrollador) liberar la fecha de inicio de las afiliaciones: se mantiene que no puede ser anterior al ingreso del trabajador. Tampoco se cambia la lista de cajas: Comfandi se crea desde Configuración → Seguridad social.

**No se incluye.** Borrar físicamente un documento o su archivo, reemplazar el archivo de un documento en el mismo registro, abrir un documento anulado, y editar documentos de ventas o de SST (EPP, plan, capacitaciones, ausentismo).

**Presupuesto.** Se tomó como dentro del presupuesto (aprobado por el desarrollador el 14/12/2026); a confirmar con el cliente.

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Si algún rol (p. ej. el gerente) debe poder abrir un documento anulado como evidencia (hoy nadie) | RF-PER-32 |
| Si la afiliación a pensión y cesantías debe poder empezar antes del ingreso (el trabajador puede venir de otro fondo); hoy ninguna afiliación puede | RF-PER-04 |

### CC-13 · 15 de diciembre de 2026 · Capacitaciones dictadas por entidades externas (ARL y otras)

**Origen.** La pestaña Capacitaciones del módulo SST solo cubre el plan de capacitación que la empresa da a sus trabajadores (con programación, asistencia por trabajador, alertas y cobertura). No había dónde registrar las capacitaciones que dictan entidades externas, como la ARL, ni guardar sus soportes.

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-SST-24 | **Registrar capacitaciones dictadas por una entidad externa**: fecha en que se dictó (no puede ser futura), tema, capacitador, entidad o empresa que la dictó (texto libre, con las ya usadas como sugerencia), horas, número de asistentes y observaciones (las tres últimas opcionales). Se consultan por año, se corrigen con auditoría (antes y después) y, si se registraron por error, se **anulan** con motivo obligatorio (no se borran) | Debe | 2 |
| RF-SST-25 | **Adjuntar los soportes de cada capacitación externa**: listado de asistencia, certificado o fotos (PDF, PNG o JPG de hasta 10 MB, varios por capacitación), con el mismo mecanismo de RF-SST-21: se abren solo con sesión válida y permiso, y no se borran. Una capacitación anulada conserva sus soportes pero ya no admite nuevos | Debe | 2 |
| RF-SST-26 | **Reporte**: las capacitaciones externas del año salen en una tabla aparte dentro del reporte de capacitaciones de RF-SST-22 (fecha, entidad, capacitador, tema, horas, asistentes y número de soportes), en pantalla, PDF y Excel. No entran en la cobertura del plan y las anuladas no se listan ni suman | Debería | 2 |

**Reglas de negocio.**
- Tabla propia (`CapacitacionExterna`), separada del plan de capacitación: no tiene estado, programación ni alertas, no envía correos y no cuenta en la cobertura ni en los contadores de la pestaña. Es el registro de lo que ya ocurrió.
- Pantalla: dentro de SST → Capacitaciones, una segunda lista "Capacitaciones externas (ARL y otras)" junto a "Plan de capacitación", con resumen del año (cantidad, horas, asistentes y entidades), formulario corto, detalle con soportes y anulación.
- Permisos: ver con `sst.ver` y registrar, corregir, anular y adjuntar con `sst.gestionar` (también el contratista SST); no se agregan permisos (siguen 46). Solo alcance total (no se restringe por proyecto). El rol Soporte técnico solo lee.
- Auditoría: `CAPACITACION_EXTERNA_CREAR`, `_EDITAR` y `_ANULAR`; la subida de un soporte usa la misma acción de los demás adjuntos SST.
- Migración aditiva `20261215150032_capacitacion_externa`: tabla nueva, columna opcional `DocumentoSst.capacitacionExternaId` y la regla de "un solo dueño" por adjunto ampliada a cinco registros. La base impide borrar una capacitación, modificar una anulada y dejar una anulación incompleta. Hay que respaldar antes de desplegar; no hace falta `sembrar-catalogos.sh` (no hay catálogos nuevos).

**No se incluye.** Asistencia trabajador por trabajador (solo el número de asistentes; si se necesita, se puede reutilizar la asistencia del plan), alertas o avisos por correo, vincular una capacitación externa a una actividad del plan, y carga desde Excel.

**Presupuesto.** Se tomó como dentro del presupuesto (aprobado por el desarrollador el 15/12/2026); a confirmar con el cliente.

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Si la empresa necesita la asistencia por trabajador de las capacitaciones de la ARL (hoy solo el número de asistentes) | RF-SST-24 |
| Si las capacitaciones externas deben contar para la cobertura del plan o para el cumplimiento de los estándares mínimos | RF-SST-26 |

### CC-14 · 16 de diciembre de 2026 · Desprendible de pago, soporte firmado y liquidación por retiro

**Origen.** Al liquidar la quincena el administrador necesita imprimir el desprendible de pago de cada trabajador, que el trabajador lo firme al recibirlo y poder guardar en el sistema el soporte firmado (PDF o foto) como prueba de que recibió el pago. Además, poder liquidar a un trabajador cuando se retira de la empresa como otro pago de nómina. Construye RF-PER-08, que había quedado fuera en CC-05.

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-PER-33 | **Imprimir el desprendible de pago** (cumple RF-PER-08 en su parte imprimible): un desprendible por cada pago de nómina (trabajador, obra y período; quien trabajó en dos obras recibe dos). Trae los datos de la empresa, un **consecutivo propio** (N-000001, sin saltos ni repetidos, nunca reutilizado), trabajador, obra, período, fecha y medio de pago, el detalle (días por valor día, horas extra, otros pagos como la prima, descuentos y anticipos), lo devengado, los descuentos, el **neto pagado** en número y letras, el texto de recibido a conformidad (editable por el gerente en Configuración) y espacio para firma, cédula y fecha de recibido. Se imprime uno solo o **todos los de una liquidación** en un PDF con dos por hoja. El primer clic lo emite y los siguientes entregan el mismo documento. Si el pago se corrige (RF-PER-26), el desprendible vigente se anula con su motivo y se emite uno nuevo con otro número. Lleva además el **total de días laborados en la quincena sumando todas las obras** (los pagos del mismo trabajador cuyo período se cruza con el del pago), con el desglose por obra cuando trabajó en más de una; se calcula al emitir y queda en la fotografía. Antes de imprimir, la pantalla avisa qué otras obras suman a ese total y, si después de imprimir se liquidó otra obra, que el papel quedó con un total distinto al de hoy | Debe | 3 |
| RF-PER-34 | **Soporte firmado del desprendible**: adjuntar el desprendible firmado por el trabajador (PDF, PNG o JPG de hasta 10 MB) con la fecha en que lo firmó; el desprendible muestra su estado (sin imprimir, por firmar o firmado) y se filtran los pendientes por firmar. Un soporte equivocado no se borra: se anula con motivo y se adjunta el correcto. Con un soporte firmado vigente el pago ya no se puede corregir hasta anular ese soporte con motivo. Se abre solo con sesión y permiso, y todo queda auditado. En la lista de liquidaciones cada una muestra cuántos desprendibles están sin imprimir, por firmar y firmados, y se pueden filtrar las que tienen alguno sin firmar | Debe | 3 |
| RF-PER-35 | **Liquidación por retiro como otro pago de nómina**: un nuevo tipo de otro pago, "Liquidación por retiro", con el valor que se digita y una descripción obligatoria (el sistema **no calcula** cesantías, intereses, prima, vacaciones ni indemnización: lo digita quien liquida, validado por el asesor laboral). Un trabajador retirado solo se puede pagar con este concepto y una sola vez; se liquida desde su ficha, aparece en su desprendible para firma y suma al costo de la obra y a lo pagado como los demás otros pagos (RF-PER-28). La liquidación puede llevar varios renglones (un concepto cada uno, con su valor y su descripción) y se carga a la obra que el usuario elige, con los días del último período y los anticipos o descuentos pendientes en el mismo pago | Debe | 3 |

**Reglas de negocio.**
- El desprendible es una fotografía (`contenido`) de lo impreso el día que se emitió, igual que el recibo de caja: si luego cambia el valor día, la obra o la configuración de la empresa, el ya emitido no cambia. La base impide borrarlo o editarlo; solo se anula (fecha, quién y motivo completos) y a lo sumo hay uno vigente por pago.
- Consecutivo: serie `DESPRENDIBLE_NOMINA` con el mecanismo genérico (`siguienteConsecutivo`, dentro de la transacción de la emisión). Se numera en orden alfabético por trabajador para que la pila impresa sea fácil de repartir.
- Permisos: emitir e imprimir con `nomina.gestionar` (gerente y administrador); no se agregan permisos (siguen 46). El PDF se descarga solo con sesión y permiso `nomina.ver`. El contratista SST y Consulta no ven nómina. Soporte técnico (solo lectura) no emite.
- Auditoría: `NOMINA_DESPRENDIBLE_EMITIR`, `NOMINA_DESPRENDIBLE_ANULAR`, `NOMINA_DESPRENDIBLE_SOPORTE_ADJUNTAR` y `NOMINA_DESPRENDIBLE_SOPORTE_ANULAR`.
- Soporte firmado (RF-PER-34): tabla propia `SoporteDesprendible` (no `DocumentoTrabajador`, para que el contratista SST nunca vea nómina). Adjuntar y anular con `nomina.gestionar`; abrirlo con `nomina.ver`. La fecha de firma no puede ser futura ni anterior al día en que se emitió el desprendible. A lo sumo un soporte vigente por desprendible; la base impide borrarlos, editarlos y adjuntar a un desprendible ya reemplazado. Un pago con el desprendible firmado no se corrige hasta anular el soporte.
- Total de días de la quincena (RF-PER-33): `nomina/dias-quincena.ts` (puro) suma los días de todas las obras; se guarda en `contenido.diasQuincena` al emitir (opcional: los emitidos antes no lo traen y el PDF no lleva la línea). Sin migración. Limitación conocida: lo impreso no cambia, así que se liquidan todas las obras de la quincena antes de imprimir; si no, la lista de pagos avisa del desfase.
- Migraciones aditivas `20261216204700_desprendible_nomina` (Paso 1: tabla `DesprendibleNomina` y la columna opcional `ConfiguracionEmpresa.textoLegalDesprendible`), `20261216210153_soporte_desprendible` (Paso 2: tabla `SoporteDesprendible`) y `20261216211500_liquidacion_retiro` (Paso 3: un valor del enum `TipoNovedad`). Hay que respaldar antes de desplegar; no hace falta `sembrar-catalogos.sh`.

- Liquidación por retiro (RF-PER-35): valor nuevo `LIQUIDACION_RETIRO` en `TipoNovedad` (migración aditiva `20261216211500_liquidacion_retiro`). Reglas puras en `nomina/retiro.ts`: solo la recibe un trabajador retirado, una sola vez por trabajador (aunque se reactive y se retire de nuevo), el período no puede empezar después de la fecha de retiro, y a un retirado solo se le liquida con ella (sin quincena común). Al corregir ese pago no se le puede quitar la liquidación ni repetirla. La pantalla "Liquidar retiro" está en la ficha del trabajador retirado (`/trabajadores/:id/liquidar-retiro`, `nomina.gestionar`) y se corrige después con la pantalla de Liquidaciones.

**Estado.** Pasos 1 (RF-PER-33), 2 (RF-PER-34) y 3 (RF-PER-35) y el total de días de la quincena: construidos, verificados, commiteados y DESPLEGADOS a producción el 16/12/2026.

**No se incluye.** Calcular prestaciones o la liquidación final, paz y salvo y certificados laborales, enviar el desprendible por correo (parte de RF-PER-08 que queda fuera) o WhatsApp, y la firma electrónica dentro de la plataforma (solo se adjunta el documento ya firmado en papel).

**Presupuesto.** Se toma como dentro del presupuesto (aprobado por el desarrollador el 16/12/2026); a confirmar con el cliente.

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Texto de recibido a conformidad que debe llevar el desprendible (concepto de la abogada); mientras no se defina sale una frase neutra | RF-PER-33 |
| Si el desprendible debe enviarse también por correo al trabajador | RF-PER-08 |
| Obra a la que se carga la liquidación por retiro (hoy la elige el usuario y sugiere la del último pago) y si el cliente prefiere un listado fijo de conceptos en lugar de renglones libres (hoy son libres) | RF-PER-35 |

### CC-15 · 16 de diciembre de 2026 · Cambiar el valor de una venta ya registrada

**Origen.** El valor de una venta se digita al registrarla (sale prellenado con el precio del lote y se puede cambiar). Pero el trato con el cliente cambia después —por ejemplo, el lote sube de precio con el avance de la obra, de $55.000.000 a $57.000.000 o a un valor menor— y hoy, una vez registrada la venta, ni el valor total ni el lote se pueden cambiar: CC-08 solo mueve fechas y reparte valores entre cuotas **con el total fijo**. Pedido por el desarrollador el 16/12/2026: que el gerente y el administrador puedan hacerlo.

**Requerimientos nuevos.**

| ID | Requerimiento | Prioridad | Etapa |
|---|---|---|---|
| RF-VEN-18 | **Cambiar el valor total de una venta ya registrada** (activa, de contado o financiada), subiéndolo o bajándolo: pesos enteros mayores a cero y **mayores a lo ya pagado**; la diferencia se reparte por defecto en partes iguales entre las cuotas que faltan y no tienen ningún pago (la cuota inicial pendiente cuenta como una más; el sobrante de la división va a la última; si todas las que faltan tienen pagos parciales, va a la última de ellas), y se puede repartir a mano con la condición de que las cuotas sumen el nuevo valor. Una cuota pagada no cambia y una con pagos no queda por debajo de lo pagado. Con vista previa, motivo obligatorio (mínimo 10 caracteres) y auditoría del valor y de las cuotas anteriores y nuevas. Lo hacen el gerente y el administrador (permiso nuevo `ventas.cambiar_valor`) | Debe | 2 |
| RF-VEN-19 | El cambio de valor **no toca** el precio del lote en su ficha (es el precio de lista y sigue editándose aparte mientras el lote está disponible o separado), **ni los recibos ya emitidos** (son una fotografía de su momento); el saldo, la cartera, la mora, el estado de cuenta y los reportes se recalculan con las cuotas nuevas, y a las cuotas que cambian se les libera el recordatorio para que el cliente reciba el del nuevo valor. No aplica a ventas desistidas ni pendientes de aprobación por excepción (primero se aprueban) | Debe | 2 |

**Reglas de negocio.**
- Reglas puras en `ventas/cambiar-valor-venta.ts` (`validarNuevoValorTotal`, `repartirDiferencia`); el reparto a mano reutiliza `calcularCambiosDeValor` de CC-08, que ganó un parámetro opcional de total esperado (sin él, su comportamiento no cambia).
- `POST /ventas/:id/cambiar-valor` (`ventas.cambiar_valor`; `CambiarValorVentaService`, con bloqueo de la venta, `soloVistaPrevia` y auditoría `VENTA_CAMBIAR_VALOR`). Actualiza `Venta.valorTotal` y, si cambia la cuota 0, `Venta.cuotaInicial` (en una venta de contado es el valor total).
- Antes de repartir se exige que las cuotas sumen el valor de la venta; si no cuadran (dato anterior inconsistente) se rechaza con 409.
- Las comisiones son de valor fijo y no se mueven. La venta financiada con un acuerdo de pago vigente (CC-07) se puede cambiar igual.
- Permiso nuevo: `ventas.cambiar_valor` (ahora 47). Gerente y administrador lo tienen; para quitárselo al administrador basta una línea en `permisos.ts` y un despliegue. El rol Soporte técnico no lo recibe (lista explícita). Rutas: 403 para Consulta y contratista, 401 sin sesión.
- Pantalla: `components/TarjetaCambiarValor.tsx` en el detalle de la venta (nuevo valor, motivo, vista previa, "Repartir a mano").
- Sin migración.

**Estado.** Construido, verificado en la demostración (ventas con y sin abonos, reparto automático y a mano, 375 px, 403/401), commiteado y DESPLEGADO a producción el 16/12/2026.

**No se incluye.** Cambiar el valor de una venta desistida, cambiar el precio de un lote ya vendido o escriturado en su ficha, ni un historial visible del valor en el detalle de la venta (queda en auditoría). Si el cliente quiere que bajar el valor lo apruebe solo el gerente, se separa en un segundo permiso.

**Presupuesto.** Se toma como dentro del presupuesto (aprobado por el desarrollador el 16/12/2026); a confirmar con el cliente.

**Puntos por confirmar derivados de este cambio:**

| Punto | Requerimientos afectados |
|---|---|
| Si bajar el valor de una venta debe aprobarlo solo el gerente (hoy lo hacen ambos roles, con motivo y auditoría) | RF-VEN-18 |
| Si el cliente debe recibir un documento o aviso cuando cambia el valor de su venta (hoy no se envía nada; los recibos y el contrato firmado no se reemplazan) | RF-VEN-19 |
