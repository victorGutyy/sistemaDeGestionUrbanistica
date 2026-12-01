-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoNovedad" ADD VALUE 'PRIMA_SERVICIOS';
ALTER TYPE "TipoNovedad" ADD VALUE 'BONIFICACION';
ALTER TYPE "TipoNovedad" ADD VALUE 'OTRO_PAGO';

-- AlterTable
ALTER TABLE "PagoNomina" ADD COLUMN     "valorOtrosPagos" DECIMAL(14,2);
