const express = require("express");
const router = express.Router();
const registrationController = require("../controllers/registrationController");
const validateRegistration = require("../middleware/validateRegistration");
const idempotencyMiddleware = require("../middleware/idempotency");

router.get("/", registrationController.getRegistrations);
router.post("/", idempotencyMiddleware, validateRegistration, registrationController.registerStudent);
router.post("/reset-demo", registrationController.resetSampleData);
router.delete("/:studentId/:eventId", registrationController.cancelRegistration);

module.exports = router;
