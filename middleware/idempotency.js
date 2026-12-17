const IdempotencyKey = require("../models/IdempotencyKey");

const idempotencyMiddleware = async (req, res, next) => {
  const key = req.header("Idempotency-Key");
  if (!key) return next();

  try {
    const existing = await IdempotencyKey.findOne({ key }).lean();
    if (existing) {
      return res.status(existing.statusCode).json(existing.responseBody);
    }

    const originalJson = res.json.bind(res);
    res.json = async (body) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        try {
          await IdempotencyKey.create({
            key,
            statusCode: res.statusCode,
            responseBody: body
          });
        } catch (err) {
          // Ignore duplicate race if identical keys hit simultaneously
        }
      }
      return originalJson(body);
    };

    next();
  } catch (err) {
    next(err);
  }
};

module.exports = idempotencyMiddleware;
