import * as pemilikTagihanService from "../../services/pemilik-services/pemilik-tagihan-service.js";

export const getDaftarTagihanPemilik = async (req, res, next) => {
  try {
    const daftarTagihan = await pemilikTagihanService.ambilDaftarTagihanPemilik(
      req.query,
    );

    res.status(200).json({
      status: "sukses",
      pesan: "Berhasil memuat daftar tagihan penyewa.",
      total: daftarTagihan.length,
      data: daftarTagihan,
    });
  } catch (error) {
    next(error);
  }
};
