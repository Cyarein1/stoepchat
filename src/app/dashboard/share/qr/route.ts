import QRCode from "qrcode";
import { requireBusiness } from "@/lib/auth/session";
import { chatLink } from "@/lib/share-links";

/** Downloads the QR code, large enough to print on a poster. */
export async function GET() {
  const { business } = await requireBusiness();
  const png = await QRCode.toBuffer(chatLink(business.slug), { width: 1200, margin: 4 });
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="${business.slug}-qr-code.png"`,
      "Cache-Control": "private, no-store",
    },
  });
}
