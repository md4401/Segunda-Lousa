ALTER TABLE "live_games" ADD COLUMN "mode" text DEFAULT 'classico' NOT NULL;
--> statement-breakpoint
ALTER TABLE "live_games" ADD COLUMN "class_id" uuid REFERENCES "classes"("id") ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE "live_players" ADD COLUMN "team" text;
--> statement-breakpoint
ALTER TABLE "live_games" ADD COLUMN "allow_anon" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "live_games" ADD COLUMN "imagens" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "live_quizzes" ADD COLUMN "imagens" jsonb DEFAULT '[]'::jsonb NOT NULL;
