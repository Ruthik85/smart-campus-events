const mongoose = require("mongoose");

const registrationSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    dept: {
      type: String,
      required: true,
      enum: ["CSE", "ECE", "CSM", "IT", "EEE", "MECH"]
    },
    email: { type: String, required: true, trim: true, lowercase: true },
    eventId: { type: String, required: true, trim: true, uppercase: true },
    status: {
      type: String,
      required: true,
      enum: ["CONFIRMED", "WAITLIST"],
      default: "CONFIRMED"
    },
    timestamp: { type: Number, default: () => Date.now() },
    isDeleted: { type: Boolean, default: false }
  },
  { timestamps: true }
);

registrationSchema.index(
  { studentId: 1, eventId: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

registrationSchema.index({ eventId: 1, status: 1, isDeleted: 1, timestamp: 1 });

module.exports = mongoose.model("Registration", registrationSchema);
