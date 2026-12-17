const Setting = require("../models/Setting");
const logAudit = require("../utils/audit");

exports.getDeptLimitValue = async () => {
  let setting = await Setting.findOne({ key: "global" });
  if (!setting) {
    setting = await Setting.create({ key: "global", deptLimit: 2 });
  }
  return setting.deptLimit;
};

exports.getSettings = async (req, res, next) => {
  try {
    const deptLimit = await exports.getDeptLimitValue();
    res.json({ deptLimit });
  } catch (err) {
    next(err);
  }
};

exports.updateDeptLimit = async (req, res, next) => {
  try {
    const deptLimit = parseInt(req.body.deptLimit, 10);
    if (isNaN(deptLimit) || deptLimit < 1 || deptLimit > 50) {
      return res.status(400).json({ message: "Department limit must be between 1 and 50." });
    }

    const oldSetting = await Setting.findOne({ key: "global" }).lean();
    const setting = await Setting.findOneAndUpdate(
      { key: "global" },
      { deptLimit },
      { new: true, upsert: true }
    ).lean();

    await logAudit({
      collectionName: "settings",
      recordId: "global",
      action: oldSetting ? "UPDATE" : "CREATE",
      oldValue: oldSetting || null,
      newValue: setting
    });

    res.json({ message: "Department limit updated.", deptLimit: setting.deptLimit });
  } catch (err) {
    next(err);
  }
};
