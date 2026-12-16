-- AlterTable
ALTER TABLE "alertes" ADD COLUMN     "critique_at" TIMESTAMP(3),
ADD COLUMN     "ignoree_at" TIMESTAMP(3),
ADD COLUMN     "ignoree_par_id" UUID,
ADD COLUMN     "motif" TEXT;

-- AddForeignKey
ALTER TABLE "alertes" ADD CONSTRAINT "alertes_ignoree_par_id_fkey" FOREIGN KEY ("ignoree_par_id") REFERENCES "utilisateurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- « Ignorer une alerte » demande un motif (docs/01-fonctionnalites.md F8, D75)
ALTER TABLE "alertes" ADD CONSTRAINT "ck_alertes_motif_si_ignoree"
  CHECK ("statut" <> 'IGNOREE' OR length(btrim(coalesce("motif", ''))) > 0);

-- Alertes déjà CRITIQUE : leur passage au niveau critique est leur détection
UPDATE "alertes" SET "critique_at" = "detectee_at" WHERE "niveau" = 'CRITIQUE' AND "critique_at" IS NULL;
