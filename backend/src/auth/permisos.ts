// Catálogo de permisos del sistema: la lista COMPLETA de cosas que se pueden
// autorizar. Cada endpoint exige uno (decorador @Permiso) y cada rol (tabla
// RolUsuario) guarda cuáles tiene. Agregar un rol nuevo no requiere tocar los
// módulos; agregar una capacidad nueva sí: se suma aquí y se exige en el endpoint.
//
// Nombre: "<módulo>.<acción>".
export const PERMISOS = {
  PROYECTOS_VER: 'proyectos.ver',
  PROYECTOS_GESTIONAR: 'proyectos.gestionar', // crear proyectos y lotes
  PROYECTOS_CAMBIAR_ESTADO: 'proyectos.cambiar_estado', // finalizar / reactivar
  CLIENTES_VER: 'clientes.ver',
  CLIENTES_CREAR: 'clientes.crear',
  CLIENTES_EDITAR: 'clientes.editar', // editar datos y autorización de un cliente
  VENTAS_VER: 'ventas.ver',
  VENTAS_CREAR: 'ventas.crear',
  VENTAS_AUTORIZAR: 'ventas.autorizar', // aprobar o rechazar ventas con excepción
  VENTAS_DESISTIR: 'ventas.desistir', // registrar el desistimiento de una venta
  VENTAS_AJUSTAR_PLAN: 'ventas.ajustar_plan', // reprogramar las fechas del plan de pagos de una venta ya registrada
  // Cambiar el valor total de una venta ya registrada (CC-15, RF-VEN-18). Gerente y administrador; para quitárselo al administrador, agrega
  // `permiso !== PERMISOS.VENTAS_CAMBIAR_VALOR &&` al filtro de su rol más abajo y despliega. Cada uso queda en la auditoría.
  VENTAS_CAMBIAR_VALOR: 'ventas.cambiar_valor',
  // Ampliar el plazo de una venta por encima del máximo configurado (RF-VEN-17). El gerente lo tiene siempre. El ADMINISTRADOR lo tiene
  // de forma TEMPORAL mientras dura la migración de las ventas desde Excel (decisión del 20/11/2026): para quitárselo, agrega en el filtro
  // del rol ADMINISTRADOR más abajo la línea `permiso !== PERMISOS.VENTAS_EXCEDER_PLAZO &&` y despliega. Cada uso queda en la auditoría.
  VENTAS_EXCEDER_PLAZO: 'ventas.exceder_plazo',
  ABONOS_VER: 'abonos.ver',
  ABONOS_REGISTRAR: 'abonos.registrar',
  ABONOS_ANULAR: 'abonos.anular', // anular un abono y su recibo (solo gerente)
  ABONOS_VERIFICAR: 'abonos.verificar', // confirmar los pagos por consignación o transferencia contra el extracto
  CARTERA_VER: 'cartera.ver',
  CAJA_VER: 'caja.ver', // ver los cierres de caja
  CAJA_CERRAR: 'caja.cerrar', // generar y cerrar cierres de caja
  CAJA_APROBAR: 'caja.aprobar', // aprobar o devolver un cierre (solo gerente)
  FINANZAS_VER: 'finanzas.ver',
  FINANZAS_REGISTRAR: 'finanzas.registrar',
  FINANZAS_ANULAR: 'finanzas.anular', // anular un egreso o ingreso (solo gerente)
  NOMINA_VER: 'nomina.ver',
  NOMINA_GESTIONAR: 'nomina.gestionar', // trabajadores y pagos
  DASHBOARD_VER: 'dashboard.ver',
  RECORDATORIOS_EJECUTAR: 'recordatorios.ejecutar',
  CONFIGURACION_VER: 'configuracion.ver',
  CONFIGURACION_EDITAR: 'configuracion.editar',
  USUARIOS_GESTIONAR: 'usuarios.gestionar',
  AUDITORIA_VER: 'auditoria.ver', // consultar la auditoría (solo gerente)
  IMPORTACION_GESTIONAR: 'importacion.gestionar', // cargar datos desde Excel (solo gerente)
  EXPORTACION_COMPLETA: 'exportacion.completa', // exportar todos los datos a Excel (solo gerente)
  EQUIPOS_GESTIONAR: 'equipos.gestionar', // registrar y editar equipos de maquinaria
  EQUIPOS_BAJA: 'equipos.baja', // dar de baja o reactivar un equipo (solo gerente)
  ACUERDOS_GESTIONAR: 'acuerdos.gestionar', // registrar y finalizar acuerdos de pago de una venta (pausan avisos y el interés de mora)
  COMISIONES_VER: 'comisiones.ver', // ver las comisiones de venta y su reporte
  COMISIONES_PAGAR: 'comisiones.pagar', // pagar una comisión (crea su egreso)
  COMISIONES_ANULAR: 'comisiones.anular', // anular una comisión, pendiente o pagada (solo gerente)
  REPORTES_VER: 'reportes.ver', // consultar y exportar los reportes (cada uno respeta el alcance por proyecto)
  NOTIFICACIONES_VER: 'notificaciones.ver', // consultar el historial de avisos a clientes
  NOTIFICACIONES_ENVIAR: 'notificaciones.enviar', // reenviar un recibo por correo y abrir el mensaje de WhatsApp
  // CC-03: seguridad y salud en el trabajo. Los dos últimos son datos delicados y por eso van aparte (RF-USR-11).
  SST_VER: 'sst.ver', // ver el módulo SST y la ficha básica del trabajador (sin salario ni pagos)
  SST_GESTIONAR: 'sst.gestionar', // registrar y editar la información de SST
  SST_DIAGNOSTICOS_VER: 'sst.diagnosticos_ver', // ver los diagnósticos de incapacidades (dato de salud, Ley 1581)
  SST_VALORES_VER: 'sst.valores_ver', // ver los valores liquidados del ausentismo
} as const;

export type Permiso = (typeof PERMISOS)[keyof typeof PERMISOS];

export const TODOS_LOS_PERMISOS: Permiso[] = Object.values(PERMISOS);

export function esPermisoValido(valor: string): valor is Permiso {
  return (TODOS_LOS_PERMISOS as string[]).includes(valor);
}

export interface DefinicionRolSistema {
  clave: string;
  nombre: string;
  descripcion: string;
  permisos: Permiso[];
  limitablePorProyecto: boolean;
}

export const CLAVE_GERENTE = 'GERENTE';
export const CLAVE_CONTRATISTA_SST = 'CONTRATISTA_SST';
export const CLAVE_SOPORTE_TECNICO = 'SOPORTE_TECNICO';

// Roles que trae el sistema. Su lista de permisos se sincroniza desde aquí al
// arrancar la app (RolesService.onModuleInit): si mañana se agrega un permiso
// nuevo, el gerente lo recibe sin migración. Los roles que el gerente cree a
// futuro (p. ej. jurídico) viven solo en la base de datos.
export const ROLES_SISTEMA: DefinicionRolSistema[] = [
  {
    clave: CLAVE_GERENTE,
    nombre: 'Gerente',
    descripcion: 'Control total: configuración, usuarios, aprobaciones y auditoría.',
    permisos: TODOS_LOS_PERMISOS,
    limitablePorProyecto: false,
  },
  {
    clave: 'ADMINISTRADOR',
    nombre: 'Administrador',
    descripcion: 'Operación diaria: ventas, abonos, egresos y personal. Ve todos los proyectos.',
    permisos: TODOS_LOS_PERMISOS.filter(
      (permiso) =>
        permiso !== PERMISOS.CONFIGURACION_EDITAR &&
        permiso !== PERMISOS.USUARIOS_GESTIONAR &&
        permiso !== PERMISOS.VENTAS_AUTORIZAR &&
        permiso !== PERMISOS.VENTAS_DESISTIR &&
        permiso !== PERMISOS.ABONOS_ANULAR &&
        permiso !== PERMISOS.FINANZAS_ANULAR &&
        permiso !== PERMISOS.CAJA_APROBAR &&
        permiso !== PERMISOS.AUDITORIA_VER &&
        permiso !== PERMISOS.IMPORTACION_GESTIONAR &&
        permiso !== PERMISOS.EXPORTACION_COMPLETA &&
        permiso !== PERMISOS.EQUIPOS_BAJA &&
        permiso !== PERMISOS.COMISIONES_ANULAR &&
        permiso !== PERMISOS.PROYECTOS_CAMBIAR_ESTADO &&
        // Los diagnósticos son datos de salud: el administrador no los ve por defecto (RF-USR-11). El gerente puede
        // dárselos creando un rol propio o editando el suyo.
        permiso !== PERMISOS.SST_DIAGNOSTICOS_VER,
    ),
    limitablePorProyecto: false,
  },
  {
    clave: CLAVE_CONTRATISTA_SST,
    nombre: 'Contratista SST',
    descripcion: 'Persona externa de seguridad y salud en el trabajo: ve y gestiona solo el módulo SST, incluidos los diagnósticos. No ve valores liquidados, salarios, dinero ni proyectos.',
    permisos: [PERMISOS.SST_VER, PERMISOS.SST_GESTIONAR, PERMISOS.SST_DIAGNOSTICOS_VER],
    limitablePorProyecto: false,
  },
  {
    clave: CLAVE_SOPORTE_TECNICO,
    nombre: 'Soporte técnico',
    descripcion:
      'Para quien desarrolla y da soporte al sistema: ve todos los módulos pero no puede registrar, cambiar ni anular nada. No gestiona usuarios y no ve diagnósticos de incapacidades (datos de salud).',
    // Lista explícita, a propósito: un permiso nuevo NO se incluye solo. Solo lectura: ningún permiso de acción, ni
    // usuarios.gestionar (permite crear y editar cuentas) ni sst.diagnosticos_ver (dato de salud, Ley 1581).
    permisos: [
      PERMISOS.PROYECTOS_VER,
      PERMISOS.CLIENTES_VER,
      PERMISOS.VENTAS_VER,
      PERMISOS.ABONOS_VER,
      PERMISOS.CARTERA_VER,
      PERMISOS.CAJA_VER,
      PERMISOS.FINANZAS_VER,
      PERMISOS.NOMINA_VER,
      PERMISOS.DASHBOARD_VER,
      PERMISOS.CONFIGURACION_VER,
      PERMISOS.AUDITORIA_VER,
      PERMISOS.COMISIONES_VER,
      PERMISOS.REPORTES_VER,
      PERMISOS.NOTIFICACIONES_VER,
      PERMISOS.SST_VER,
      PERMISOS.SST_VALORES_VER,
    ],
    limitablePorProyecto: false,
  },
  {
    clave: 'CONSULTA',
    nombre: 'Consulta',
    descripcion: 'Solo lectura de los datos de proyectos. No ve nómina ni configuración.',
    permisos: [
      PERMISOS.PROYECTOS_VER,
      PERMISOS.CLIENTES_VER,
      PERMISOS.VENTAS_VER,
      PERMISOS.ABONOS_VER,
      PERMISOS.CARTERA_VER,
      PERMISOS.FINANZAS_VER,
      PERMISOS.DASHBOARD_VER,
      PERMISOS.REPORTES_VER,
    ],
    limitablePorProyecto: true,
  },
];
