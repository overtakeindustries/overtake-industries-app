import "server-only";

import QRCode from "qrcode";

export async function qrSvg(value: string) {
  return QRCode.toString(value, {
    type: "svg",
    margin: 1,
    width: 240,
    color: { dark: "#090909", light: "#ffffff" },
    errorCorrectionLevel: "M",
  });
}
