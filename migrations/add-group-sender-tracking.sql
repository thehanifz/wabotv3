-- ============================================
-- MIGRATION: Tambah tracking untuk pesan grup
-- Tanggal: 2026-02-19
-- Deskripsi: 
--   - Tambah kolom groupId, senderId untuk tracking pesan grup
--   - Tambah kolom webhookSent untuk track webhook per session
--   - Tambah kolom processedAt untuk waktu pemrosesan
--   - PERBAIKAN: Unique index berdasarkan sessionId, bukan accountId
-- ============================================

-- Tambah kolom baru ke table Messages
ALTER TABLE "Messages" 
ADD COLUMN IF NOT EXISTS "groupId" VARCHAR(255) NULL,
ADD COLUMN IF NOT EXISTS "senderId" VARCHAR(255) NULL,
ADD COLUMN IF NOT EXISTS "webhookSent" BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS "processedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Update data lama dengan nilai default
UPDATE "Messages" 
SET 
    "webhookSent" = TRUE, 
    "processedAt" = "timestamp"
WHERE "webhookSent" IS NULL OR "webhookSent" = FALSE;

-- ============================================
-- PERBAIKAN INDEX - INI PENTING!
-- ============================================

-- Drop index lama yang berdasarkan accountId
DROP INDEX IF EXISTS "Messages_messageId_accountId_key";

-- Buat index unik baru berdasarkan sessionId
-- Ini memastikan setiap session bisa punya pesan dengan messageId yang sama
CREATE UNIQUE INDEX IF NOT EXISTS "messages_messageId_sessionId_key" ON "Messages"("messageId", "sessionId");

-- Tambah index untuk performa pencarian
CREATE INDEX IF NOT EXISTS "messages_groupId_idx" ON "Messages"("groupId");
CREATE INDEX IF NOT EXISTS "messages_senderId_idx" ON "Messages"("senderId");
CREATE INDEX IF NOT EXISTS "messages_webhookSent_idx" ON "Messages"("webhookSent");
CREATE INDEX IF NOT EXISTS "messages_sessionId_idx" ON "Messages"("sessionId");
CREATE INDEX IF NOT EXISTS "messages_accountId_idx" ON "Messages"("accountId");

-- Tambah index composite untuk query yang lebih efisien
CREATE INDEX IF NOT EXISTS "messages_sessionId_webhookSent_idx" ON "Messages"("sessionId", "webhookSent");

-- Log migration selesai
DO $$
BEGIN
    RAISE NOTICE 'Migration berhasil: Tabel Messages telah diperbarui dengan kolom groupId, senderId, webhookSent, processedAt';
    RAISE NOTICE 'Index unik diubah dari (messageId, accountId) ke (messageId, sessionId)';
END $$;
