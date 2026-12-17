const mongoose = require("mongoose");

const idempotencyKeySchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, trim: true },
  statusCode: { type: Number, required: true },
  responseBody: { type: mongoose.Schema.Types.Mixed, required: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("IdempotencyKey", idempotencyKeySchema, "idempotencykeys");
