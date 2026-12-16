-- CC-14 (RF-PER-35): la liquidación por retiro como otro tipo de otro pago de nómina. Migración aditiva: un valor nuevo del enum
-- TipoNovedad. No toca ningún dato existente.

-- AlterEnum
ALTER TYPE "TipoNovedad" ADD VALUE 'LIQUIDACION_RETIRO';
