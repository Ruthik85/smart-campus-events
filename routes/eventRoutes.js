const express = require("express");
const router = express.Router();
const eventController = require("../controllers/eventController");

router.get("/", eventController.getEventsWithStats);
router.post("/", eventController.createEvent);

module.exports = router;
