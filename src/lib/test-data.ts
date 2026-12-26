/**
 * Valeurs fictives pratiques pour créer un profil d'émetteur en mode démo
 * ou en mode test Stripe. Adaptées à la devise / région du programme.
 */
export interface CardholderFormValues {
  firstName: string;
  lastName: string;
  dob: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export function getCardholderPreset(currency: string): CardholderFormValues {
  const cur = (currency || "eur").toLowerCase();
  if (cur === "usd") {
    return {
      firstName: "Jenny",
      lastName: "Rosen",
      dob: "1981-11-01",
      phone: "+18008675309",
      line1: "123 Main Street",
      line2: "",
      city: "San Francisco",
      state: "CA",
      postalCode: "94111",
      country: "US",
    };
  }
  if (cur === "gbp") {
    return {
      firstName: "Jenny",
      lastName: "Rosen",
      dob: "1981-11-01",
      phone: "+447700900077",
      line1: "221B Baker Street",
      line2: "",
      city: "London",
      state: "",
      postalCode: "NW1 6XE",
      country: "GB",
    };
  }
  return {
    firstName: "Jenny",
    lastName: "Rosen",
    dob: "1981-11-01",
    phone: "+33612345678",
    line1: "10 Rue de la Paix",
    line2: "",
    city: "Paris",
    state: "",
    postalCode: "75002",
    country: "FR",
  };
}
