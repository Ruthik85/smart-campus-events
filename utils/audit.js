const AuditLog = require("../models/AuditLog");

async function logAudit({ collectionName, recordId, action, oldValue = null, newValue = null }) {
  await AuditLog.create({
    collectionName,
    recordId: String(recordId),
    action,
    oldValue,
    newValue,
    time: new Date()
  });
}

module.exports = logAudit;
