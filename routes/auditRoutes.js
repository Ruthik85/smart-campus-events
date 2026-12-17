const express = require("express");
const AuditLog = require("../models/AuditLog");
const router = express.Router();

router.get("/", async (req, res, next) => {
  try {
    const filter = req.query.recordId ? { recordId: String(req.query.recordId) } : {};
    const logs = await AuditLog.find(filter).sort({ time: -1 }).lean();
    res.json(logs);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
