const Event = require("../models/Event");
const Registration = require("../models/Registration");
const Setting = require("../models/Setting");
const { getDeptLimitValue } = require("./settingController");
const logAudit = require("../utils/audit");

async function syncEventCounters() {
  const events = await Event.find().lean();
  const activeConfirmed = await Registration.find({
    status: "CONFIRMED",
    isDeleted: false
  }).lean();

  for (const ev of events) {
    const evConfirmed = activeConfirmed.filter((r) => r.eventId === ev.id);
    const deptCounts = {};
    for (const r of evConfirmed) {
      deptCounts[r.dept] = (deptCounts[r.dept] || 0) + 1;
    }
    await Event.updateOne(
      { id: ev.id },
      { $set: { confirmedCount: evConfirmed.length, deptCounts } }
    );
  }
}

exports.syncEventCounters = syncEventCounters;

exports.getRegistrations = async (req, res, next) => {
  try {
    const { studentId, eventId, dept } = req.query;
    const filter = { isDeleted: false };

    if (studentId) {
      filter.studentId = { $regex: studentId.trim(), $options: "i" };
    }
    if (eventId && eventId !== "ALL") {
      filter.eventId = eventId.toUpperCase();
    }
    if (dept && dept !== "ALL") {
      filter.dept = dept.toUpperCase();
    }

    const [registrations, allWaitlisted] = await Promise.all([
      Registration.find(filter).sort({ timestamp: 1 }).lean(),
      Registration.find({ status: "WAITLIST", isDeleted: false }).sort({ timestamp: 1 }).lean()
    ]);

    const rankMap = {};
    const eventCounters = {};
    for (const w of allWaitlisted) {
      eventCounters[w.eventId] = (eventCounters[w.eventId] || 0) + 1;
      rankMap[`${w.studentId}_${w.eventId}`] = eventCounters[w.eventId];
    }

    const result = registrations.map((r) => ({
      ...r,
      waitlistPosition: r.status === "WAITLIST" ? rankMap[`${r.studentId}_${r.eventId}`] : null
    }));

    res.json(result);
  } catch (err) {
    next(err);
  }
};

exports.registerStudent = async (req, res, next) => {
  try {
    const { studentId, name, dept, eventId, email } = req.body;

    const eventExists = await Event.findOne({ id: eventId }).lean();
    if (!eventExists) {
      return res.status(404).json({ message: "Selected campus event not found." });
    }

    const existing = await Registration.findOne({ studentId, eventId, isDeleted: false }).lean();
    if (existing) {
      return res.status(409).json({
        message: `Student ${studentId} is already registered or waitlisted for ${eventExists.name}.`
      });
    }

    const deptLimit = await getDeptLimitValue();

    const claimedEvent = await Event.findOneAndUpdate(
      {
        id: eventId,
        $expr: {
          $and: [
            { $lt: ["$confirmedCount", "$maxSeats"] },
            { $lt: [{ $ifNull: [`$deptCounts.${dept}`, 0] }, deptLimit] }
          ]
        }
      },
      { $inc: { confirmedCount: 1, [`deptCounts.${dept}`]: 1 } },
      { new: true }
    );

    const assignedStatus = claimedEvent ? "CONFIRMED" : "WAITLIST";
    const reason = !claimedEvent
      ? eventExists.confirmedCount >= eventExists.maxSeats
        ? "Event has reached maximum seat capacity"
        : `Department (${dept}) reached its limit of ${deptLimit} confirmed seat(s) for this event`
      : "";

    let registration;
    try {
      registration = await Registration.create({
        studentId,
        name,
        dept,
        email,
        eventId,
        status: assignedStatus,
        timestamp: Date.now(),
        isDeleted: false
      });
    } catch (createErr) {
      if (claimedEvent) {
        await Event.updateOne(
          { id: eventId },
          { $inc: { confirmedCount: -1, [`deptCounts.${dept}`]: -1 } }
        );
      }
      throw createErr;
    }

    await logAudit({
      collectionName: "registrations",
      recordId: `${studentId}_${eventId}`,
      action: "CREATE",
      oldValue: null,
      newValue: registration.toObject()
    });

    const waitlistPosition =
      assignedStatus === "WAITLIST"
        ? await Registration.countDocuments({ eventId, status: "WAITLIST", isDeleted: false })
        : null;

    res.status(201).json({
      registration,
      eventName: eventExists.name,
      reason,
      waitlistPosition
    });
  } catch (err) {
    next(err);
  }
};

exports.cancelRegistration = async (req, res, next) => {
  try {
    const sId = req.params.studentId.toUpperCase();
    const eId = req.params.eventId.toUpperCase();

    const oldDoc = await Registration.findOneAndUpdate(
      { studentId: sId, eventId: eId, isDeleted: false },
      { $set: { isDeleted: true } },
      { new: false }
    ).lean();

    if (!oldDoc) {
      return res.status(404).json({ message: "Registration record not found." });
    }

    await logAudit({
      collectionName: "registrations",
      recordId: `${sId}_${eId}`,
      action: "DELETE",
      oldValue: oldDoc,
      newValue: { ...oldDoc, isDeleted: true }
    });

    let promoted = null;

    if (oldDoc.status === "CONFIRMED") {
      await Event.updateOne(
        { id: eId },
        { $inc: { confirmedCount: -1, [`deptCounts.${oldDoc.dept}`]: -1 } }
      );

      const deptLimit = await getDeptLimitValue();
      const waitlistCandidates = await Registration.find({
        eventId: eId,
        status: "WAITLIST",
        isDeleted: false
      }).sort({ timestamp: 1 });

      for (const candidate of waitlistCandidates) {
        const claimed = await Event.findOneAndUpdate(
          {
            id: eId,
            $expr: {
              $and: [
                { $lt: ["$confirmedCount", "$maxSeats"] },
                { $lt: [{ $ifNull: [`$deptCounts.${candidate.dept}`, 0] }, deptLimit] }
              ]
            }
          },
          { $inc: { confirmedCount: 1, [`deptCounts.${candidate.dept}`]: 1 } },
          { new: true }
        );

        if (claimed) {
          const prev = candidate.toObject();
          candidate.status = "CONFIRMED";
          await candidate.save();
          promoted = candidate;

          await logAudit({
            collectionName: "registrations",
            recordId: `${candidate.studentId}_${eId}`,
            action: "UPDATE",
            oldValue: prev,
            newValue: candidate.toObject()
          });
          break;
        }
      }
    }

    const event = await Event.findOne({ id: eId }).lean();
    res.json({
      message: "Registration soft-deleted.",
      removed: oldDoc,
      eventName: event ? event.name : eId,
      promoted
    });
  } catch (err) {
    next(err);
  }
};

exports.importFromLocalStorage = async (req, res, next) => {
  try {
    const { events = [], registrations = [], deptLimit } = req.body;
    let importedEvents = 0;
    let importedRegs = 0;

    if (deptLimit) {
      await Setting.findOneAndUpdate(
        { key: "global" },
        { deptLimit: Number(deptLimit) },
        { upsert: true }
      );
    }

    for (const ev of events) {
      const evId = String(ev.id).trim().toUpperCase();
      const result = await Event.updateOne(
        { id: evId },
        {
          $setOnInsert: {
            id: evId,
            name: String(ev.name).trim(),
            maxSeats: Number(ev.maxSeats),
            confirmedCount: 0,
            deptCounts: {}
          }
        },
        { upsert: true }
      );
      if (result.upsertedCount > 0) importedEvents++;
    }

    for (const reg of registrations) {
      const sId = String(reg.studentId).trim().toUpperCase();
      const eId = String(reg.eventId).trim().toUpperCase();
      const result = await Registration.updateOne(
        { studentId: sId, eventId: eId, isDeleted: false },
        {
          $setOnInsert: {
            studentId: sId,
            name: String(reg.name).trim(),
            dept: String(reg.dept).trim().toUpperCase(),
            email: String(reg.email).trim().toLowerCase(),
            eventId: eId,
            status: reg.status === "WAITLIST" ? "WAITLIST" : "CONFIRMED",
            timestamp: reg.timestamp || Date.now(),
            isDeleted: false
          }
        },
        { upsert: true }
      );
      if (result.upsertedCount > 0) importedRegs++;
    }

    await syncEventCounters();

    res.status(200).json({
      message: "Import completed without duplicates.",
      importedEvents,
      importedRegs
    });
  } catch (err) {
    next(err);
  }
};

exports.resetSampleData = async (req, res, next) => {
  try {
    await Promise.all([
      Event.deleteMany({}),
      Registration.deleteMany({}),
      Setting.findOneAndUpdate({ key: "global" }, { deptLimit: 2 }, { upsert: true })
    ]);

    await Event.insertMany([
      { id: "E101", name: "Hackathon", maxSeats: 3, confirmedCount: 0, deptCounts: {} },
      { id: "E102", name: "AI Workshop", maxSeats: 2, confirmedCount: 0, deptCounts: {} },
      { id: "E103", name: "Web Development", maxSeats: 4, confirmedCount: 0, deptCounts: {} }
    ]);

    await Registration.insertMany([
      { studentId: "101", name: "Rahul", dept: "CSE", email: "rahul101@campus.edu", eventId: "E101", status: "CONFIRMED", timestamp: 1700000001000, isDeleted: false },
      { studentId: "102", name: "Priya", dept: "ECE", email: "priya102@campus.edu", eventId: "E101", status: "CONFIRMED", timestamp: 1700000002000, isDeleted: false },
      { studentId: "103", name: "Arjun", dept: "CSM", email: "arjun103@campus.edu", eventId: "E101", status: "CONFIRMED", timestamp: 1700000003000, isDeleted: false },
      { studentId: "104", name: "Sneha", dept: "CSE", email: "sneha104@campus.edu", eventId: "E101", status: "WAITLIST", timestamp: 1700000004000, isDeleted: false },
      { studentId: "105", name: "Kiran", dept: "IT", email: "kiran105@campus.edu", eventId: "E102", status: "CONFIRMED", timestamp: 1700000005000, isDeleted: false }
    ]);

    await syncEventCounters();

    res.json({ message: "Sample events and student registrations have been restored in MongoDB." });
  } catch (err) {
    next(err);
  }
};
