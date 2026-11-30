import * as pemilikKeuanganService from "../../services/pemilik-services/pemilik-keuangan-service.js";
import * as pemilikGenerateService from "../../services/pemilik-services/pemilik-generate-service.js";

export const getKeuanganPemilik = async (req, res, next) => {
  try {
    const hasil = await pemilikKeuanganService.ambilKeuanganPemilik(req.query);

    const responsJson = {
      status: "sukses",
      pesan: "Berhasil memuat laporan transaksi keuangan kas.",
      "filter-aktif": hasil["filter-aktif"],
      ringkasan: hasil.ringkasan,
    };

    if (hasil["rekap-bulanan"]) {
      responsJson["rekap-bulanan"] = hasil["rekap-bulanan"];
    }

    responsJson.data = hasil.transaksi;

    res.status(200).json(responsJson);
  } catch (error) {
    next(error);
  }
};

export const getRingkasanKeuanganPemilik = async (req, res, next) => {
  try {
    const ringkasan =
      await pemilikKeuanganService.ambilRingkasanKeuanganPemilik(req.query);

    res.status(200).json({
      status: "sukses",
      pesan: "Berhasil memuat ringkasan saldo dan kas kost.",
      data: ringkasan,
    });
  } catch (error) {
    next(error);
  }
};

export const cetakLaporanKeuanganPdf = async (req, res, next) => {
  try {
    const pdfBuffer =
      await pemilikGenerateService.buatLaporanKeuanganPemilikPdf(req.query);
    const stempelWaktu = new Date().toISOString().slice(0, 10);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Laporan-Keuangan-Kost-${stempelWaktu}.pdf"`,
    );
    res.setHeader("Content-Length", pdfBuffer.length);

    res.status(200).send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};
