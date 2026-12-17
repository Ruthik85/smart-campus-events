const Event = require("../models/Event");
const Registration = require("../models/Registration");
const { getDeptLimitValue } = require("./settingController");
const logAudit = require("../utils/audit");

exports.getEventsWithStats = async (req, res, next) => {
  try {
    const [events, activeRegs, deptLimit] = await Promise.all([
      Event.find().sort({ id: 1 }).lean(),
      Registration.find({ isDeleted: false }).lean(),
      getDeptLimitValue()
    ]);

    const enrichedEvents = events.map((ev) => {
      const eventRegs = activeRegs.filter((r) => r.eventId === ev.id);
      const confirmed = eventRegs.filter((r) => r.status === "CONFIRMED");
      const waitlist = eventRegs.filter((r) => r.status === "WAITLIST");

      const deptCounts = confirmed.reduce((acc, r) => {
        acc[r.dept] = (acc[r.dept] || 0) + 1;
        return acc;
      }, {});

      return {
        ...ev,
        confirmedCount: confirmed.length,
        availableSeats: Math.max(0, ev.maxSeats - confirmed.length),
        waitlistCount: waitlist.length,
        deptCounts
      };
    });

    res.json({ events: enrichedEvents, deptLimit });
  } catch (err) {
    next(err);
  }
};

exports.createEvent = async (req, res, next) => {
  try {
    const { id, name, maxSeats } = req.body;
    const event = await Event.create({
      id: String(id).trim().toUpperCase(),
      name: String(name).trim(),
      maxSeats: Number(maxSeats),
      confirmedCount: 0,
      deptCounts: {}
    });

    await logAudit({
      collectionName: "events",
      recordId: event.id,
      action: "CREATE",
      oldValue: null,
      newValue: event.toObject()
    });

    res.status(201).json(event);
  } catch (err) {
    next(err);
  }
};
