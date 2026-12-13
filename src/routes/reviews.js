const express = require("express");
const { createOtpStore } = require("../services/otp");

const isGmail = (email) => /^[^\s@]+@gmail\.com$/i.test(email);
const normalise = (value) => String(value || "").trim().toLowerCase();

// "sourav@gmail.com" -> "sou***@gmail.com"
function maskEmail(email) {
  if (!email || !email.includes("@")) return "Anonymous";
  const [local, domain] = email.split("@");
  return `${local.slice(0, 3)}***@${domain}`;
}

// Gmail one-time code, then one review per address
module.exports = ({ getDb, mailer, otp = createOtpStore() }) => {
  const router = express.Router();

  router.post("/send-otp", async (req, res) => {
    if (!mailer) return res.status(503).json({ error: "Email verification is temporarily unavailable." });
    try {
      const email = normalise(req.body?.email);
      if (!isGmail(email)) return res.status(400).json({ error: "Please enter a valid @gmail.com address." });

      const db = getDb();
      if (db && (await db.collection("reviews").findOne({ email }))) {
        return res.status(409).json({ error: "This Gmail address has already submitted a review." });
      }

      await mailer(email, otp.issue(email));
      res.json({ sent: true });
    } catch (err) {
      console.error("send-otp error:", err.message);
      res.status(500).json({ error: "Couldn't send the verification code. Double-check the address and try again." });
    }
  });

  router.post("/verify-otp", (req, res) => {
    const failure = otp.verify(normalise(req.body?.email), String(req.body?.code || "").trim());
    if (failure) return res.status(failure.status).json({ error: failure.error });
    res.json({ verified: true });
  });

  // ---------- POST /api/reviews ----------
  router.post("/reviews", async (req, res) => {
    const db = getDb();
    if (!db) return res.status(503).json({ error: "Reviews are temporarily unavailable." });
    try {
      const { email: rawEmail, rating, comment } = req.body || {};
      const email = normalise(rawEmail);
      const r = Number(rating);

      if (!isGmail(email)) return res.status(400).json({ error: "A valid @gmail.com address is required." });
      if (!r || r < 1 || r > 5) return res.status(400).json({ error: "Rating must be between 1 and 5." });
      if (typeof comment !== "string" || !comment.trim()) return res.status(400).json({ error: "A comment is required." });

      if (!otp.isVerified(email)) {
        return res.status(403).json({ error: "Please verify your Gmail address with the code first." });
      }

      // One review per verified email
      const existing = await db.collection("reviews").findOne({ email });
      if (existing) {
        otp.remove(email);
        return res.status(409).json({ error: "This Gmail address has already submitted a review." });
      }

      const doc = {
        email,
        rating: Math.round(r),
        comment: comment.trim().slice(0, 500),
        createdAt: new Date(),
      };
      await db.collection("reviews").insertOne(doc);
      otp.remove(email); // one-time use
      res.json({ success: true });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ error: "This Gmail address has already submitted a review." });
      }
      console.error("review submit error:", err.message);
      res.status(500).json({ error: "Failed to submit review." });
    }
  });

  // ---------- GET /api/reviews ----------
  router.get("/reviews", async (req, res) => {
    const db = getDb();
    if (!db) return res.json({ reviews: [] });
    try {
      const reviews = await db.collection("reviews").find({}).sort({ createdAt: -1 }).limit(20).toArray();
      // Never send full email addresses to the browser.
      res.json({
        reviews: reviews.map(({ email, rating, comment, createdAt }) => ({
          name: maskEmail(email),
          rating,
          comment,
          createdAt,
        })),
      });
    } catch (err) {
      console.error("reviews fetch error:", err.message);
      res.status(500).json({ error: "Failed to load reviews." });
    }
  });

  return router;
};
