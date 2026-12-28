/** The email service will not deliver this email, so sending it again is pointless. */
export class EmailRefusedError extends Error {
  override name = "EmailRefusedError";
}
