import express from "express";
import { getDaftarTagihanPemilik } from "../../controllers/pemilik-controllers/pemilik-tagihan-controller.js";

const router = express.Router();

router.get("/tagihan", getDaftarTagihanPemilik);

export default router;
