-- CC-14 (RF-PER-34): soporte firmado del desprendible de pago de nómina. Migración aditiva: una tabla nueva. No toca ningún dato existente.

-- CreateTable
CREATE TABLE "SoporteDesprendible" (
    "id" TEXT NOT NULL,
    "desprendibleId" TEXT NOT NULL,
    "fechaFirma" TIMESTAMP(3) NOT NULL,
    "nombreOriginal" TEXT NOT NULL,
    "ruta" TEXT NOT NULL,
    "tipoMime" TEXT NOT NULL,
    "tamano" INTEGER NOT NULL,
    "subidoPorId" TEXT NOT NULL,
    "anuladoEn" TIMESTAMP(3),
    "anuladoPorId" TEXT,
    "motivoAnulacion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SoporteDesprendible_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SoporteDesprendible_desprendibleId_idx" ON "SoporteDesprendible"("desprendibleId");

-- AddForeignKey
ALTER TABLE "SoporteDesprendible" ADD CONSTRAINT "SoporteDesprendible_desprendibleId_fkey" FOREIGN KEY ("desprendibleId") REFERENCES "DesprendibleNomina"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SoporteDesprendible" ADD CONSTRAINT "SoporteDesprendible_subidoPorId_fkey" FOREIGN KEY ("subidoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SoporteDesprendible" ADD CONSTRAINT "SoporteDesprendible_anuladoPorId_fkey" FOREIGN KEY ("anuladoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas de la base de datos (la validación del servidor no es la única barrera).
-- Un desprendible tiene a lo sumo un soporte vigente: los anulados quedan como historia.
CREATE UNIQUE INDEX "SoporteDesprendible_vigente_key" ON "SoporteDesprendible"("desprendibleId") WHERE "anuladoEn" IS NULL;

-- La anulación está completa (fecha, quién y motivo) o no existe.
ALTER TABLE "SoporteDesprendible" ADD CONSTRAINT "SoporteDesprendible_anulacion_completa" CHECK (
  ("anuladoEn" IS NOT NULL AND "anuladoPorId" IS NOT NULL AND "motivoAnulacion" IS NOT NULL AND btrim("motivoAnulacion") <> '')
  OR ("anuladoEn" IS NULL AND "anuladoPorId" IS NULL AND "motivoAnulacion" IS NULL)
);

-- Un soporte no se borra ni se edita: lo único que cambia es su anulación, una sola vez. Y no se adjunta a un desprendible ya
-- anulado (reemplazado por una corrección del pago): ese desprendible ya no corresponde a lo pagado.
CREATE FUNCTION "proteger_soporte_desprendible"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Un soporte de desprendible no se puede borrar: se anula indicando el motivo';
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF EXISTS (SELECT 1 FROM "DesprendibleNomina" WHERE "id" = NEW."desprendibleId" AND "anuladoEn" IS NOT NULL) THEN
      RAISE EXCEPTION 'El desprendible fue reemplazado: ya no admite soportes';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD."anuladoEn" IS NOT NULL THEN
    RAISE EXCEPTION 'Un soporte anulado ya no se modifica';
  END IF;
  IF NEW."desprendibleId" IS DISTINCT FROM OLD."desprendibleId"
     OR NEW."fechaFirma" IS DISTINCT FROM OLD."fechaFirma"
     OR NEW."nombreOriginal" IS DISTINCT FROM OLD."nombreOriginal"
     OR NEW."ruta" IS DISTINCT FROM OLD."ruta"
     OR NEW."tipoMime" IS DISTINCT FROM OLD."tipoMime"
     OR NEW."tamano" IS DISTINCT FROM OLD."tamano"
     OR NEW."subidoPorId" IS DISTINCT FROM OLD."subidoPorId"
     OR NEW."createdAt" IS DISTINCT FROM OLD."createdAt" THEN
    RAISE EXCEPTION 'Un soporte de desprendible no se edita: solo se anula';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER "SoporteDesprendible_protegido" BEFORE INSERT OR UPDATE OR DELETE ON "SoporteDesprendible"
  FOR EACH ROW EXECUTE FUNCTION "proteger_soporte_desprendible"();
