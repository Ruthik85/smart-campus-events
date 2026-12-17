const validateRegistration = (req, res, next) => {
  const { studentId, name, dept, eventId, email } = req.body;
  const idRegex = /^[A-Za-z0-9_-]{2,20}$/;
  const nameRegex = /^[A-Za-z\s.'-]{2,50}$/;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const allowedDepts = ["CSE", "ECE", "CSM", "IT", "EEE", "MECH"];

  if (!studentId || !idRegex.test(String(studentId).trim())) {
    return res.status(400).json({ message: "Student ID must be 2–20 alphanumeric characters." });
  }
  if (!name || !nameRegex.test(String(name).trim())) {
    return res.status(400).json({ message: "Name must contain at least 2 valid alphabetic characters." });
  }
  if (!dept || !allowedDepts.includes(String(dept).trim().toUpperCase())) {
    return res.status(400).json({ message: "Please select a valid department." });
  }
  if (!eventId || !String(eventId).trim()) {
    return res.status(400).json({ message: "Please select a valid campus event." });
  }
  if (!email || !emailRegex.test(String(email).trim())) {
    return res.status(400).json({ message: "Please enter a valid email address." });
  }

  req.body.studentId = String(studentId).trim().toUpperCase();
  req.body.name = String(name).trim();
  req.body.dept = String(dept).trim().toUpperCase();
  req.body.eventId = String(eventId).trim().toUpperCase();
  req.body.email = String(email).trim().toLowerCase();

  next();
};

module.exports = validateRegistration;
