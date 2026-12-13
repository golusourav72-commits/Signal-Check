const express = require("express");

// Anonymous usage counts
module.exports = ({ getDb }) => {
  const router = express.Router();

  // ---------- POST /api/track-scan ----------
  // Fire-and-forget usage counter — called once per completed full scan.
  router.post("/track-scan", async (req, res) => {
    const db = getDb();
    if (!db) return res.json({ tracked: false });
    try {
      const pillars = Array.isArray(req.body?.pillars) ? req.body.pillars.slice(0, 10) : [];
      await db.collection("scans").insertOne({ createdAt: new Date(), pillars });
      res.json({ tracked: true });
    } catch (err) {
      res.json({ tracked: false });
    }
  });

  // ---------- GET /api/stats ----------
  // Honest usage numbers — total scans + scans in the last 7 days, review count/average.
  router.get("/stats", async (req, res) => {
    const db = getDb();
    if (!db) return res.json({ totalScans: null, scansThisWeek: null, totalReviews: 0, avgRating: null });
    try {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const [totalScans, scansThisWeek, totalReviews, ratingAgg] = await Promise.all([
        db.collection("scans").countDocuments(),
        db.collection("scans").countDocuments({ createdAt: { $gte: weekAgo } }),
        db.collection("reviews").countDocuments(),
        db.collection("reviews").aggregate([{ $group: { _id: null, avg: { $avg: "$rating" } } }]).toArray(),
      ]);
      res.json({
        totalScans,
        scansThisWeek,
        totalReviews,
        avgRating: ratingAgg[0]?.avg ? Math.round(ratingAgg[0].avg * 10) / 10 : null,
      });
    } catch (err) {
      console.error("stats error:", err.message);
      res.status(500).json({ error: "Failed to load stats." });
    }
  });

  return router;
};
