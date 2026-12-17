require("dotenv").config();
const mongoose = require("mongoose");
const Event = require("./models/Event");
const Registration = require("./models/Registration");
const Setting = require("./models/Setting");
const { syncEventCounters } = require("./controllers/registrationController");

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);

  await Promise.all([
    Event.deleteMany({}),
    Registration.deleteMany({}),
    Setting.deleteMany({})
  ]);

  await Setting.create({ key: "global", deptLimit: 2 });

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
  console.log("Database seeded successfully.");
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
