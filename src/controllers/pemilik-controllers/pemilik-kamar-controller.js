import * as pemilikKamarService from "../../services/pemilik-services/pemilik-kamar-service.js";

export const getKetersediaanKamar = async (req, res, next) => {
  try {
    const data = await pemilikKamarService.ambilKetersediaanKamarPemilik(
      req.query,
    );

    res.status(200).json({
      status: "sukses",
      pesan: "Berhasil memuat laporan ketersediaan dan okupansi kamar.",
      data,
    });
  } catch (error) {
    next(error);
  }
};
