import express from "express";
import { getDashboardPemilik } from "../../controllers/pemilik-controllers/pemilik-dashboard-controller.js";

const router = express.Router();

router.get("/dashboard", getDashboardPemilik);

export default router;
