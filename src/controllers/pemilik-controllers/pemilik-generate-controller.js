import * as pemilikGenerateService from "../../services/pemilik-services/pemilik-generate-service.js";

export const cetakInvoiceTagihanPdf = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { infoTagihan, pdfBuffer } =
      await pemilikGenerateService.buatInvoiceTagihanPemilikPdf(id);

    const nomorAman = infoTagihan["nomor-tagihan"].replace(
      /[^a-zA-Z0-9-_]/g,
      "_",
    );
    const prefixDokumen =
      infoTagihan.status === "lunas" ? "Kuitansi" : "Invoice";

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${prefixDokumen}-${nomorAman}.pdf"`,
    );
    res.setHeader("Content-Length", pdfBuffer.length);

    res.status(200).send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};
