-- CC-13 (RF-SST-24 a 26): capacitaciones dictadas por entidades externas (la ARL, el SENA...) con sus soportes. Migración
-- aditiva: una tabla nueva, una columna opcional en DocumentoSst y el cambio de la regla "un solo dueño" de 4 a 5 posibles
-- dueños. No toca ningún dato existente.

-- AlterTable
ALTER TABLE "DocumentoSst" ADD COLUMN     "capacitacionExternaId" TEXT;

-- CreateTable
CREATE TABLE "CapacitacionExterna" (
    "id" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "tema" TEXT NOT NULL,
    "capacitador" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "horas" DECIMAL(5,2),
    "asistentes" INTEGER,
    "observaciones" TEXT,
    "anulada" BOOLEAN NOT NULL DEFAULT false,
    "anuladaEn" TIMESTAMP(3),
    "anuladaPorId" TEXT,
    "motivoAnulacion" TEXT,
    "creadaPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CapacitacionExterna_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CapacitacionExterna_fecha_idx" ON "CapacitacionExterna"("fecha");

-- CreateIndex
CREATE INDEX "DocumentoSst_capacitacionExternaId_idx" ON "DocumentoSst"("capacitacionExternaId");

-- AddForeignKey
ALTER TABLE "CapacitacionExterna" ADD CONSTRAINT "CapacitacionExterna_anuladaPorId_fkey" FOREIGN KEY ("anuladaPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CapacitacionExterna" ADD CONSTRAINT "CapacitacionExterna_creadaPorId_fkey" FOREIGN KEY ("creadaPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoSst" ADD CONSTRAINT "DocumentoSst_capacitacionExternaId_fkey" FOREIGN KEY ("capacitacionExternaId") REFERENCES "CapacitacionExterna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Reglas de la base de datos (la validación del servidor no es la única barrera): textos con contenido, horas y asistentes
-- sin signo y la anulación completa (fecha, quién y motivo, o nada).
ALTER TABLE "CapacitacionExterna" ADD CONSTRAINT "CapacitacionExterna_textos_no_vacios" CHECK (
  btrim("tema") <> '' AND btrim("capacitador") <> '' AND btrim("entidad") <> ''
);
ALTER TABLE "CapacitacionExterna" ADD CONSTRAINT "CapacitacionExterna_horas_validas" CHECK ("horas" IS NULL OR "horas" > 0);
ALTER TABLE "CapacitacionExterna" ADD CONSTRAINT "CapacitacionExterna_asistentes_validos" CHECK ("asistentes" IS NULL OR "asistentes" >= 0);
ALTER TABLE "CapacitacionExterna" ADD CONSTRAINT "CapacitacionExterna_anulacion_completa" CHECK (
  ("anulada" AND "anuladaEn" IS NOT NULL AND "anuladaPorId" IS NOT NULL AND "motivoAnulacion" IS NOT NULL AND btrim("motivoAnulacion") <> '')
  OR (NOT "anulada" AND "anuladaEn" IS NULL AND "anuladaPorId" IS NULL AND "motivoAnulacion" IS NULL)
);

-- Un registro anulado ya no se modifica ni se reactiva: si la capacitación sí ocurrió, se registra de nuevo.
CREATE FUNCTION "proteger_capacitacion_externa"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."anulada" THEN
    RAISE EXCEPTION 'Una capacitación externa anulada ya no se modifica: se registra de nuevo';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER "CapacitacionExterna_protegida" BEFORE UPDATE ON "CapacitacionExterna"
  FOR EACH ROW EXECUTE FUNCTION "proteger_capacitacion_externa"();

-- La información no se borra (CLAUDE.md): ni la capacitación externa ni sus adjuntos (el de los adjuntos ya existe).
CREATE TRIGGER "CapacitacionExterna_sin_borrado" BEFORE DELETE ON "CapacitacionExterna"
  FOR EACH ROW EXECUTE FUNCTION "proteger_gestion_sst"();

-- Un adjunto pertenece a exactamente uno de los cinco registros posibles.
ALTER TABLE "DocumentoSst" DROP CONSTRAINT "DocumentoSst_un_solo_dueno";
ALTER TABLE "DocumentoSst" ADD CONSTRAINT "DocumentoSst_un_solo_dueno" CHECK (
  ("entregaEppId" IS NOT NULL)::int + ("actividadPlanId" IS NOT NULL)::int + ("capacitacionId" IS NOT NULL)::int
  + ("capacitacionExternaId" IS NOT NULL)::int + ("ausentismoId" IS NOT NULL)::int = 1
);
