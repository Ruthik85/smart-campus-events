const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema({
  collectionName: { type: String, required: true },
  recordId: { type: String, required: true },
  action: { type: String, enum: ["CREATE", "UPDATE", "DELETE"], required: true },
  oldValue: { type: mongoose.Schema.Types.Mixed, default: null },
  newValue: { type: mongoose.Schema.Types.Mixed, default: null },
  time: { type: Date, default: Date.now }
});

auditLogSchema.index({ recordId: 1, time: -1 });

module.exports = mongoose.model("AuditLog", auditLogSchema, "auditlogs");
