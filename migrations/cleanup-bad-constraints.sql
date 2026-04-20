-- ============================================
-- CLEANUP: Hapus constraint unik yang salah
-- ============================================

-- Hapus semua constraint unik yang salah pada messageId saja
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key1";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key2";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key3";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key4";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key5";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key6";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key7";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key8";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key9";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key10";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key11";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key12";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key13";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key14";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key15";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key16";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key17";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key18";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key19";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key20";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key21";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key22";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key23";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key24";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key25";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key26";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key27";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key28";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key29";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key30";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key31";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key32";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key33";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key34";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key35";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key36";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key37";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key38";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key39";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key40";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key41";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key42";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key43";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key44";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key45";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key46";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key47";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key48";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key49";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key50";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key51";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key52";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key53";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key54";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key55";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key56";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key57";
ALTER TABLE "Messages" DROP CONSTRAINT IF EXISTS "Messages_messageId_key58";

-- Hapus index unik lama yang berdasarkan accountId (INI YANG MENYEBABKAN ERROR!)
DROP INDEX IF EXISTS messages_message_id_account_id;

-- Hapus duplikat index sessionId (kita hanya butuh 1 yang benar)
DROP INDEX IF EXISTS messages_message_id_session_id;

-- Verify constraint dan index yang tersisa
SELECT 
    'CONSTRAINT' as type,
    conname as name,
    pg_get_constraintdef(oid) as definition
FROM pg_constraint 
WHERE conrelid = '"Messages"'::regclass 
AND conname LIKE '%messageId%'
UNION ALL
SELECT 
    'INDEX' as type,
    indexname as name,
    indexdef as definition
FROM pg_indexes 
WHERE tablename='Messages' 
AND indexname LIKE '%message%'
ORDER BY name;
