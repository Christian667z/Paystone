/** Erreur métier liée à l'émission de cartes (Stripe ou démo). */
export class IssuingError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 502, code?: string) {
    super(message);
    this.name = "IssuingError";
    this.status = status;
    this.code = code;
  }
}
