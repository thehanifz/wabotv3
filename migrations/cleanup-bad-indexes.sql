-- ============================================
-- CLEANUP: Hapus index unik yang salah
-- ============================================

-- Hapus semua index unik yang salah pada messageId saja (Messages_messageId_key1, key2, dst)
DROP INDEX IF EXISTS "Messages_messageId_key";
DROP INDEX IF EXISTS "Messages_messageId_key1";
DROP INDEX IF EXISTS "Messages_messageId_key2";
DROP INDEX IF EXISTS "Messages_messageId_key3";
DROP INDEX IF EXISTS "Messages_messageId_key4";
DROP INDEX IF EXISTS "Messages_messageId_key5";
DROP INDEX IF EXISTS "Messages_messageId_key6";
DROP INDEX IF EXISTS "Messages_messageId_key7";
DROP INDEX IF EXISTS "Messages_messageId_key8";
DROP INDEX IF EXISTS "Messages_messageId_key9";
DROP INDEX IF EXISTS "Messages_messageId_key10";
DROP INDEX IF EXISTS "Messages_messageId_key11";
DROP INDEX IF EXISTS "Messages_messageId_key12";
DROP INDEX IF EXISTS "Messages_messageId_key13";
DROP INDEX IF EXISTS "Messages_messageId_key14";
DROP INDEX IF EXISTS "Messages_messageId_key15";
DROP INDEX IF EXISTS "Messages_messageId_key16";
DROP INDEX IF EXISTS "Messages_messageId_key17";
DROP INDEX IF EXISTS "Messages_messageId_key18";
DROP INDEX IF EXISTS "Messages_messageId_key19";
DROP INDEX IF EXISTS "Messages_messageId_key20";
DROP INDEX IF EXISTS "Messages_messageId_key21";
DROP INDEX IF EXISTS "Messages_messageId_key22";
DROP INDEX IF EXISTS "Messages_messageId_key23";
DROP INDEX IF EXISTS "Messages_messageId_key24";
DROP INDEX IF EXISTS "Messages_messageId_key25";
DROP INDEX IF EXISTS "Messages_messageId_key26";
DROP INDEX IF EXISTS "Messages_messageId_key27";
DROP INDEX IF EXISTS "Messages_messageId_key28";
DROP INDEX IF EXISTS "Messages_messageId_key29";
DROP INDEX IF EXISTS "Messages_messageId_key30";
DROP INDEX IF EXISTS "Messages_messageId_key31";
DROP INDEX IF EXISTS "Messages_messageId_key32";
DROP INDEX IF EXISTS "Messages_messageId_key33";
DROP INDEX IF EXISTS "Messages_messageId_key34";
DROP INDEX IF EXISTS "Messages_messageId_key35";
DROP INDEX IF EXISTS "Messages_messageId_key36";
DROP INDEX IF EXISTS "Messages_messageId_key37";
DROP INDEX IF EXISTS "Messages_messageId_key38";
DROP INDEX IF EXISTS "Messages_messageId_key39";
DROP INDEX IF EXISTS "Messages_messageId_key40";
DROP INDEX IF EXISTS "Messages_messageId_key41";
DROP INDEX IF EXISTS "Messages_messageId_key42";
DROP INDEX IF EXISTS "Messages_messageId_key43";
DROP INDEX IF EXISTS "Messages_messageId_key44";
DROP INDEX IF EXISTS "Messages_messageId_key45";
DROP INDEX IF EXISTS "Messages_messageId_key46";
DROP INDEX IF EXISTS "Messages_messageId_key47";
DROP INDEX IF EXISTS "Messages_messageId_key48";
DROP INDEX IF EXISTS "Messages_messageId_key49";
DROP INDEX IF EXISTS "Messages_messageId_key50";
DROP INDEX IF EXISTS "Messages_messageId_key51";
DROP INDEX IF EXISTS "Messages_messageId_key52";
DROP INDEX IF EXISTS "Messages_messageId_key53";
DROP INDEX IF EXISTS "Messages_messageId_key54";
DROP INDEX IF EXISTS "Messages_messageId_key55";
DROP INDEX IF EXISTS "Messages_messageId_key56";
DROP INDEX IF EXISTS "Messages_messageId_key57";
DROP INDEX IF EXISTS "Messages_messageId_key58";

-- Hapus index unik lama yang berdasarkan accountId (INI YANG MENYEBABKAN ERROR!)
DROP INDEX IF EXISTS messages_message_id_account_id;

-- Hapus duplikat index sessionId (kita hanya butuh 1 yang benar)
DROP INDEX IF EXISTS messages_message_id_session_id;

-- Verify index yang tersisa
SELECT indexname, indexdef 
FROM pg_indexes 
WHERE tablename='Messages' 
AND indexname LIKE '%message%'
ORDER BY indexname;
