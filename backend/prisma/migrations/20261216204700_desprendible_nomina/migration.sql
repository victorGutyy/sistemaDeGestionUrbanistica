-- CC-14 (RF-PER-08 y RF-PER-33): desprendible de pago de nómina con consecutivo propio. Migración aditiva: una tabla nueva y una
-- columna opcional en la configuración de la empresa. No toca ningún dato existente.

-- AlterTable
ALTER TABLE "ConfiguracionEmpresa" ADD COLUMN     "textoLegalDesprendible" TEXT;

-- CreateTable
CREATE TABLE "DesprendibleNomina" (
    "id" TEXT NOT NULL,
    "serie" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "numeroTexto" TEXT NOT NULL,
    "pagoId" TEXT NOT NULL,
    "contenido" JSONB NOT NULL,
    "emitidoPorId" TEXT NOT NULL,
    "anuladoEn" TIMESTAMP(3),
    "anuladoPorId" TEXT,
    "motivoAnulacion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DesprendibleNomina_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DesprendibleNomina_numeroTexto_key" ON "DesprendibleNomina"("numeroTexto");

-- CreateIndex
CREATE INDEX "DesprendibleNomina_pagoId_idx" ON "DesprendibleNomina"("pagoId");

-- CreateIndex
CREATE UNIQUE INDEX "DesprendibleNomina_serie_numero_key" ON "DesprendibleNomina"("serie", "numero");

-- AddForeignKey
ALTER TABLE "DesprendibleNomina" ADD CONSTRAINT "DesprendibleNomina_pagoId_fkey" FOREIGN KEY ("pagoId") REFERENCES "PagoNomina"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DesprendibleNomina" ADD CONSTRAINT "DesprendibleNomina_emitidoPorId_fkey" FOREIGN KEY ("emitidoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DesprendibleNomina" ADD CONSTRAINT "DesprendibleNomina_anuladoPorId_fkey" FOREIGN KEY ("anuladoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas de la base de datos (la validación del servidor no es la única barrera).
-- Un pago tiene a lo sumo un desprendible vigente: los reemplazados quedan como historia con su número.
CREATE UNIQUE INDEX "DesprendibleNomina_pago_vigente_key" ON "DesprendibleNomina"("pagoId") WHERE "anuladoEn" IS NULL;

-- La anulación está completa (fecha, quién y motivo) o no existe.
ALTER TABLE "DesprendibleNomina" ADD CONSTRAINT "DesprendibleNomina_anulacion_completa" CHECK (
  ("anuladoEn" IS NOT NULL AND "anuladoPorId" IS NOT NULL AND "motivoAnulacion" IS NOT NULL AND btrim("motivoAnulacion") <> '')
  OR ("anuladoEn" IS NULL AND "anuladoPorId" IS NULL AND "motivoAnulacion" IS NULL)
);

-- Un desprendible emitido no se borra ni se edita: lo único que cambia es su anulación, una sola vez.
CREATE FUNCTION "proteger_desprendible_nomina"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Un desprendible de nómina no se puede borrar: se anula indicando el motivo';
  END IF;
  IF OLD."anuladoEn" IS NOT NULL THEN
    RAISE EXCEPTION 'Un desprendible anulado ya no se modifica';
  END IF;
  IF NEW."serie" IS DISTINCT FROM OLD."serie"
     OR NEW."numero" IS DISTINCT FROM OLD."numero"
     OR NEW."numeroTexto" IS DISTINCT FROM OLD."numeroTexto"
     OR NEW."pagoId" IS DISTINCT FROM OLD."pagoId"
     OR NEW."contenido" IS DISTINCT FROM OLD."contenido"
     OR NEW."emitidoPorId" IS DISTINCT FROM OLD."emitidoPorId"
     OR NEW."createdAt" IS DISTINCT FROM OLD."createdAt" THEN
    RAISE EXCEPTION 'Un desprendible de nómina emitido no se edita: solo se anula';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER "DesprendibleNomina_protegido" BEFORE UPDATE OR DELETE ON "DesprendibleNomina"
  FOR EACH ROW EXECUTE FUNCTION "proteger_desprendible_nomina"();
