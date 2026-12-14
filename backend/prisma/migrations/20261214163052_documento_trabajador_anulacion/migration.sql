-- CC-12 (RF-PER-33): un documento del trabajador subido por error se ANULA (con motivo); no se borra. Migración aditiva:
-- tres columnas opcionales; los documentos que ya existen quedan vigentes.

-- AlterTable
ALTER TABLE "DocumentoTrabajador" ADD COLUMN     "anuladoEn" TIMESTAMP(3),
ADD COLUMN     "anuladoPorId" TEXT,
ADD COLUMN     "motivoAnulacion" TEXT;

-- AddForeignKey
ALTER TABLE "DocumentoTrabajador" ADD CONSTRAINT "DocumentoTrabajador_anuladoPorId_fkey" FOREIGN KEY ("anuladoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Anulado significa las tres cosas a la vez: fecha, quién y motivo (o ninguna).
ALTER TABLE "DocumentoTrabajador" ADD CONSTRAINT "DocumentoTrabajador_anulacion_completa" CHECK (
  ("anuladoEn" IS NULL AND "anuladoPorId" IS NULL AND "motivoAnulacion" IS NULL)
  OR ("anuladoEn" IS NOT NULL AND "anuladoPorId" IS NOT NULL AND btrim("motivoAnulacion") <> '')
);

-- El archivo de un documento no se cambia (se anula y se adjunta el correcto) y un documento anulado ya no se modifica.
-- Solo se pueden editar el tipo y la descripción de uno vigente, o anularlo.
CREATE FUNCTION "proteger_documento_trabajador"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."trabajadorId" <> OLD."trabajadorId" OR NEW."nombreOriginal" <> OLD."nombreOriginal" OR NEW."ruta" <> OLD."ruta"
     OR NEW."tipoMime" <> OLD."tipoMime" OR NEW."tamano" <> OLD."tamano" OR NEW."subidoPorId" <> OLD."subidoPorId"
     OR NEW."createdAt" <> OLD."createdAt" THEN
    RAISE EXCEPTION 'El archivo de un documento no se cambia: se anula y se adjunta el correcto';
  END IF;
  IF OLD."anuladoEn" IS NOT NULL THEN
    RAISE EXCEPTION 'Un documento anulado ya no se modifica';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER "DocumentoTrabajador_proteger_cambios" BEFORE UPDATE ON "DocumentoTrabajador"
  FOR EACH ROW EXECUTE FUNCTION "proteger_documento_trabajador"();
