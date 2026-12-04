import express from "express";
import {
  verifikasiToken,
  otorisasiPeran,
} from "../../middlewares/auth-middleware.js";
import pemilikDashboardRoute from "./pemilik-dashboard-route.js";
import pemilikKamarRoute from "./pemilik-kamar-route.js";
import pemilikKeuanganRoute from "./pemilik-keuangan-route.js";
import pemilikTagihanRoute from "./pemilik-tagihan-route.js";
import pemilikGenerateRoute from "./pemilik-generate-route.js";

const router = express.Router();

router.use(verifikasiToken, otorisasiPeran("pemilik"));


router.use(pemilikDashboardRoute);
router.use(pemilikKamarRoute);
router.use(pemilikKeuanganRoute);
router.use(pemilikTagihanRoute);
router.use(pemilikGenerateRoute);

export default router;
