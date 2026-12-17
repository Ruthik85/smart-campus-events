const errorHandler = (err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err);

  if (err.code === 11000) {
    return res.status(409).json({
      message: "Duplicate entry: record already exists."
    });
  }

  if (err.name === "ValidationError") {
    return res.status(400).json({ message: err.message });
  }

  if (err.name === "CastError") {
    return res.status(400).json({ message: `Invalid ID format for field: ${err.path}` });
  }

  res.status(err.statusCode || 500).json({
    message: err.message || "Internal server error"
  });
};

module.exports = errorHandler;
