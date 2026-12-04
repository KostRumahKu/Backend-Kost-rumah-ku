import express from "express";
import {
  getKeuanganPemilik,
  getRingkasanKeuanganPemilik,
  cetakLaporanKeuanganPdf,
} from "../../controllers/pemilik-controllers/pemilik-keuangan-controller.js";
import { rateLimiterPDF } from "../../middlewares/pdf-limiter.js";

const router = express.Router();

router.get("/keuangan", getKeuanganPemilik);
router.get("/keuangan/ringkasan", getRingkasanKeuanganPemilik);
router.get("/generate/keuangan/pdf", rateLimiterPDF, cetakLaporanKeuanganPdf);

export default router;
