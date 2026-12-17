const mongoose = require("mongoose");

const settingSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  deptLimit: { type: Number, required: true, min: 1, max: 50, default: 2 }
});

module.exports = mongoose.model("Setting", settingSchema);
