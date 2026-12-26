ALTER TABLE "Organization"
  ADD COLUMN "publicFields" JSONB NOT NULL DEFAULT '{"description":false,"phone":false,"email":false,"website":false,"location":false}',
  ADD COLUMN "publicAppearance" JSONB NOT NULL DEFAULT '{"primaryColor":"#365E59","accentColor":"#365E59","background":"solid","cover":"generated","coverX":50,"coverY":50}';