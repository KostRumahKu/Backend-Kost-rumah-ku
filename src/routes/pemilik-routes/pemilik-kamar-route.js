import express from "express";
import { getKetersediaanKamar } from "../../controllers/pemilik-controllers/pemilik-kamar-controller.js";

const router = express.Router();

router.get("/kamar", getKetersediaanKamar);

export default router;
