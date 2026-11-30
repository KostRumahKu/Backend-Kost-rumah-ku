import * as pemilikDashboardService from "../../services/pemilik-services/pemilik-dashboard-service.js";

export const getDashboardPemilik = async (req, res, next) => {
  try {
    const data = await pemilikDashboardService.ambilDashboardPemilik();

    res.status(200).json({
      status: "sukses",
      pesan: "Berhasil memuat ringkasan dashboard eksekutif pemilik.",
      data,
    });
  } catch (error) {
    next(error);
  }
};
