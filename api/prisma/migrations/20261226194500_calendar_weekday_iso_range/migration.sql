-- Scheduling APIs and Temporal use ISO weekdays: Monday=1 through Sunday=7.
-- Preserve any legacy Sunday rows before moving the original 0–6 check.
UPDATE "CalendarWeeklyWindow" SET "weekday" = 7 WHERE "weekday" = 0;

ALTER TABLE "CalendarWeeklyWindow"
  DROP CONSTRAINT "calendar_weekly_window_bounds";

ALTER TABLE "CalendarWeeklyWindow"
  ADD CONSTRAINT "calendar_weekly_window_bounds"
    CHECK ("weekday" BETWEEN 1 AND 7
      AND "startMinute" BETWEEN 0 AND 1439
      AND "endMinute" BETWEEN 1 AND 1440
      AND "endMinute" > "startMinute");
