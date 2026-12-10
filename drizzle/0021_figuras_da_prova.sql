ALTER TABLE "question_images" ADD COLUMN "assessment_item_id" uuid REFERENCES "assessment_items"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "question_images" ADD COLUMN "latex" text;
--> statement-breakpoint
CREATE INDEX "question_images_item_idx" ON "question_images" ("assessment_item_id");
