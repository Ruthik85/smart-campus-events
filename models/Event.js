const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    maxSeats: { type: Number, required: true, min: 1 },
    confirmedCount: { type: Number, default: 0, min: 0 },
    deptCounts: { type: Map, of: Number, default: {} }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Event", eventSchema);
