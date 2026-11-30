import express from "express";
import { cetakInvoiceTagihanPdf } from "../../controllers/pemilik-controllers/pemilik-generate-controller.js";
import { rateLimiterPDF } from "../../middlewares/pdf-limiter.js";

const router = express.Router();

router.get(
  "/generate/tagihan/:id/pdf",
  rateLimiterPDF,
  cetakInvoiceTagihanPdf,
);

export default router;
