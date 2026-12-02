ALTER TABLE "validation_scores" ADD COLUMN "deficiency" text CHECK ("deficiency" IN ('deficiency', 'significant_deficiency', 'material_weakness'));
