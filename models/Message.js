'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Message extends Model {
    static associate(models) {
      Message.belongsTo(models.WhatsAppAccount, {
        foreignKey: 'accountId',
        onDelete: 'SET NULL',
      });
    }
  }
  Message.init(
    {
      messageId: { type: DataTypes.STRING, allowNull: false },
      direction: { type: DataTypes.ENUM('incoming', 'outgoing'), allowNull: false },
      from: { type: DataTypes.STRING, allowNull: false },
      to: { type: DataTypes.STRING, allowNull: false },
      content: { type: DataTypes.TEXT }, // Hanya untuk teks atau caption
      type: { type: DataTypes.STRING },
      status: { type: DataTypes.STRING },
      timestamp: { type: DataTypes.DATE, allowNull: false },

      // ================== PERUBAHAN DI SINI ==================
      // Menambahkan sessionId untuk dikirim ke webhook
      sessionId: { type: DataTypes.STRING },
      
      // Field baru untuk tracking pesan grup dan webhook
      groupId: { type: DataTypes.STRING, allowNull: true },      // ID grup (untuk group messages)
      senderId: { type: DataTypes.STRING, allowNull: true },     // ID pengirim (participant untuk grup)
      webhookSent: { type: DataTypes.BOOLEAN, defaultValue: false }, // Track webhook per session
      processedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }, // Waktu pesan diproses
      // =======================================================

      mediaUrl: { type: DataTypes.STRING }, // URL sementara di server kita
      mediaOriginalName: { type: DataTypes.STRING },

    },
    {
      sequelize,
      modelName: 'Message',
      indexes: [
        {
          unique: true,
          fields: ['messageId', 'sessionId'], // ← PERBAIKAN: Unique per sessionId, bukan accountId
        },
        {
          fields: ['accountId'], // Index biasa untuk foreign key lookup
        },
        {
          fields: ['groupId'], // Index untuk pencarian berdasarkan grup
        },
        {
          fields: ['senderId'], // Index untuk pencarian berdasarkan pengirim
        },
      ],
    }
  );
  return Message;
};
