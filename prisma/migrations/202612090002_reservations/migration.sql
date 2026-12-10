ALTER TABLE "Order"
 ADD COLUMN "userId" TEXT NOT NULL,
 ADD COLUMN "guestName" TEXT NOT NULL,
 ADD COLUMN "guestEmail" TEXT NOT NULL,
 ADD COLUMN "roomId" INTEGER NOT NULL,
 ADD COLUMN "roomName" TEXT NOT NULL,
 ADD COLUMN "checkIn" DATE NOT NULL,
 ADD COLUMN "checkOut" DATE NOT NULL,
 ADD COLUMN "guests" INTEGER NOT NULL,
 ADD COLUMN "nightlyRate" DOUBLE PRECISION NOT NULL,
 ADD COLUMN "stripeSessionId" TEXT;
CREATE UNIQUE INDEX "Order_stripeSessionId_key" ON "Order"("stripeSessionId");
CREATE INDEX "Order_userId_idx" ON "Order"("userId");
CREATE INDEX "Order_roomId_checkIn_checkOut_idx" ON "Order"("roomId","checkIn","checkOut");
-- Prevent concurrent overlapping bookings, even across service instances.
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Order" ADD CONSTRAINT "Order_no_overlap"
 EXCLUDE USING gist ("roomId" WITH =, daterange("checkIn","checkOut",'[)') WITH &&)
 WHERE ("status" <> 'CANCELLED');
ALTER TABLE "Order" ADD CONSTRAINT "Order_valid_dates" CHECK ("checkOut" > "checkIn");
