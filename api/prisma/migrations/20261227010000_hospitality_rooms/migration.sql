CREATE TYPE "RoomOperationalStatus" AS ENUM ('AVAILABLE', 'OUT_OF_SERVICE');

CREATE TABLE "Hotel" (
  "id" UUID NOT NULL,
  "organizationId" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "nameKey" VARCHAR(100) NOT NULL,
  "timezone" VARCHAR(100) NOT NULL,
  "checkInTime" VARCHAR(5) NOT NULL,
  "checkOutTime" VARCHAR(5) NOT NULL,
  "published" BOOLEAN NOT NULL DEFAULT false,
  "archived" BOOLEAN NOT NULL DEFAULT false,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Hotel_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Hotel_checkInTime_format" CHECK ("checkInTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  CONSTRAINT "Hotel_checkOutTime_format" CHECK ("checkOutTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
);

CREATE TABLE "RoomType" (
  "id" UUID NOT NULL,
  "organizationId" UUID NOT NULL,
  "hotelId" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "nameKey" VARCHAR(100) NOT NULL,
  "description" VARCHAR(1000),
  "maxCapacity" INTEGER NOT NULL,
  "amenities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "baseRate" DECIMAL(12,2),
  "published" BOOLEAN NOT NULL DEFAULT false,
  "archived" BOOLEAN NOT NULL DEFAULT false,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "RoomType_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RoomType_capacity_range" CHECK ("maxCapacity" BETWEEN 1 AND 30),
  CONSTRAINT "RoomType_baseRate_nonnegative" CHECK ("baseRate" IS NULL OR "baseRate" >= 0)
);

CREATE TABLE "Room" (
  "id" UUID NOT NULL,
  "organizationId" UUID NOT NULL,
  "hotelId" UUID NOT NULL,
  "roomTypeId" UUID NOT NULL,
  "name" VARCHAR(50) NOT NULL,
  "nameKey" VARCHAR(50) NOT NULL,
  "status" "RoomOperationalStatus" NOT NULL DEFAULT 'AVAILABLE',
  "note" VARCHAR(1000),
  "archived" BOOLEAN NOT NULL DEFAULT false,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Room_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Hotel_organizationId_id_key" ON "Hotel"("organizationId", "id");
CREATE UNIQUE INDEX "Hotel_organizationId_nameKey_key" ON "Hotel"("organizationId", "nameKey");
CREATE INDEX "Hotel_organizationId_archived_nameKey_id_idx" ON "Hotel"("organizationId", "archived", "nameKey", "id");
CREATE UNIQUE INDEX "RoomType_organizationId_hotelId_id_key" ON "RoomType"("organizationId", "hotelId", "id");
CREATE UNIQUE INDEX "RoomType_organizationId_hotelId_nameKey_key" ON "RoomType"("organizationId", "hotelId", "nameKey");
CREATE INDEX "RoomType_organizationId_hotelId_archived_nameKey_id_idx" ON "RoomType"("organizationId", "hotelId", "archived", "nameKey", "id");
CREATE UNIQUE INDEX "Room_organizationId_hotelId_id_key" ON "Room"("organizationId", "hotelId", "id");
CREATE UNIQUE INDEX "Room_organizationId_hotelId_nameKey_key" ON "Room"("organizationId", "hotelId", "nameKey");
CREATE INDEX "Room_organizationId_hotelId_archived_status_nameKey_id_idx" ON "Room"("organizationId", "hotelId", "archived", "status", "nameKey", "id");
CREATE INDEX "Room_organizationId_hotelId_roomTypeId_archived_idx" ON "Room"("organizationId", "hotelId", "roomTypeId", "archived");

ALTER TABLE "Hotel" ADD CONSTRAINT "Hotel_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "RoomType" ADD CONSTRAINT "RoomType_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "RoomType" ADD CONSTRAINT "RoomType_organizationId_hotelId_fkey" FOREIGN KEY ("organizationId", "hotelId") REFERENCES "Hotel"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "Room" ADD CONSTRAINT "Room_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "Room" ADD CONSTRAINT "Room_organizationId_hotelId_fkey" FOREIGN KEY ("organizationId", "hotelId") REFERENCES "Hotel"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "Room" ADD CONSTRAINT "Room_organizationId_hotelId_roomTypeId_fkey" FOREIGN KEY ("organizationId", "hotelId", "roomTypeId") REFERENCES "RoomType"("organizationId", "hotelId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
