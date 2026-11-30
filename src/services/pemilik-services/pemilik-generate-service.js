import {
  generateInvoiceTagihanPemilikPdf,
  generateLaporanKeuanganPemilikPdf,
} from "../../utils/pdf-generator-pemilik.js";
import { ambilDetailTagihanUntukPdf } from "./pemilik-tagihan-service.js";

export const buatLaporanKeuanganPemilikPdf = async (query = {}) => {
  return await generateLaporanKeuanganPemilikPdf(query);
};

export const buatInvoiceTagihanPemilikPdf = async (idTagihan) => {
  const infoTagihan = await ambilDetailTagihanUntukPdf(idTagihan);
  const pdfBuffer = await generateInvoiceTagihanPemilikPdf(idTagihan);

  return { infoTagihan, pdfBuffer };
};
