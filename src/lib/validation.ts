import { z } from "zod";
import { MAX_LIMIT_AMOUNT, MAX_LIMIT_CENTS, MIN_LIMIT_CENTS } from "./config";

/* --------------------------------- Auth ---------------------------------- */

export const registerSchema = z.object({
  name: z
    .string({ required_error: "Le nom est requis." })
    .trim()
    .min(2, "Le nom doit contenir au moins 2 caractères.")
    .max(80, "Le nom ne doit pas dépasser 80 caractères."),
  email: z
    .string({ required_error: "L'adresse e-mail est requise." })
    .trim()
    .toLowerCase()
    .email("Adresse e-mail invalide.")
    .max(254, "Adresse e-mail trop longue."),
  password: z
    .string({ required_error: "Le mot de passe est requis." })
    .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
    .max(128, "Le mot de passe est trop long."),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: "L'adresse e-mail est requise." })
    .trim()
    .toLowerCase()
    .email("Adresse e-mail invalide."),
  password: z.string({ required_error: "Le mot de passe est requis." }).min(1, "Mot de passe requis."),
});

/* ----------------------------- Profil émetteur ---------------------------- */

const namePartSchema = (label: string) =>
  z
    .string({ required_error: `${label} requis.` })
    .trim()
    .min(1, `${label} requis.`)
    .max(24, `${label} trop long.`)
    .regex(/^[\p{L}\p{M}' .,-]+$/u, "Lettres, espaces, apostrophes et tirets uniquement.");

export const cardholderSchema = z
  .object({
    firstName: namePartSchema("Prénom"),
    lastName: namePartSchema("Nom"),
    email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 ().-]{8,20}$/, "Numéro de téléphone invalide (ex. +33 6 12 34 56 78)."),
    dob: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date de naissance invalide (format attendu : AAAA-MM-JJ)."),
    line1: z.string().trim().min(5, "Adresse requise (5 caractères minimum).").max(120, "Adresse trop longue."),
    line2: z.string().trim().max(120, "Complément d'adresse trop long.").optional().default(""),
    city: z.string().trim().min(2, "Ville requise.").max(60, "Ville trop longue."),
    state: z.string().trim().max(60, "État / région trop long.").optional().default(""),
    postalCode: z.string().trim().min(2, "Code postal requis.").max(16, "Code postal invalide."),
    country: z.enum(["FR", "US", "GB", "BE", "CH", "LU", "DE", "ES", "IT", "NL", "PT", "CA"], {
      errorMap: () => ({ message: "Pays invalide." }),
    }),
    acceptTerms: z.boolean().refine((value) => value === true, {
      message: "Vous devez accepter les conditions pour créer votre profil émetteur.",
    }),
  })
  .superRefine((data, ctx) => {
    const [year, month, day] = data.dob.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    const validDate =
      date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
    if (!validDate) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dob"], message: "Date de naissance invalide." });
      return;
    }

    const today = new Date();
    let age = today.getUTCFullYear() - year;
    const monthDiff = today.getUTCMonth() - (month - 1);
    if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < day)) age -= 1;
    if (age < 18) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dob"],
        message: "Vous devez avoir au moins 18 ans pour créer un profil émetteur.",
      });
    }

    if (`${data.firstName} ${data.lastName}`.length > 24) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["lastName"],
        message: "Prénom et nom réunis ne doivent pas dépasser 24 caractères (limite d'impression Stripe).",
      });
    }

    if (["US", "CA"].includes(data.country) && data.state.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["state"],
        message: "L'état / la région est requis pour ce pays.",
      });
    }
  });

/* --------------------------------- Cartes --------------------------------- */

// Les plafonds transitent par l'API en centimes (comme chez Stripe) : 1 € = 100, 50 000 € = 5 000 000.
const limitAmountSchema = z
  .number({ invalid_type_error: "Montant invalide." })
  .finite("Montant invalide.")
  .int("Le montant doit être exprimé en centimes entiers.")
  .min(MIN_LIMIT_CENTS, "Le plafond minimum est de 1 €.")
  .max(MAX_LIMIT_CENTS, `Le plafond maximum est de ${MAX_LIMIT_AMOUNT.toLocaleString("fr-FR")} €.`)
  .nullable();

export const createCardSchema = z.object({
  label: z
    .string({ required_error: "Le nom de la carte est requis." })
    .trim()
    .min(2, "Donnez un nom à votre carte (2 caractères minimum).")
    .max(32, "Le nom de la carte ne doit pas dépasser 32 caractères."),
  kind: z.enum(["reusable", "single_use"], {
    errorMap: () => ({ message: "Type de carte invalide." }),
  }),
  limitPerTx: limitAmountSchema,
  limitMonthly: limitAmountSchema,
});

export const updateCardSchema = z
  .object({
    status: z.enum(["active", "inactive"], { errorMap: () => ({ message: "Statut invalide." }) }).optional(),
    limitPerTx: limitAmountSchema.optional(),
    limitMonthly: limitAmountSchema.optional(),
  })
  .refine(
    (data) => data.status !== undefined || data.limitPerTx !== undefined || data.limitMonthly !== undefined,
    { message: "Aucune modification fournie." },
  );

/* ------------------------------ Simulateur -------------------------------- */

export const simulateSchema = z.object({
  cardId: z.string({ required_error: "Carte requise." }).min(1, "Carte requise."),
  merchant: z
    .string({ required_error: "Nom du marchand requis." })
    .trim()
    .min(1, "Nom du marchand requis.")
    .max(48, "Nom du marchand trop long (48 caractères maximum)."),
  amount: z
    .number({ invalid_type_error: "Montant invalide." })
    .finite("Montant invalide.")
    .min(0.5, "Le montant minimum est de 0,50 €.")
    .max(5000, "Le montant maximum est de 5 000 €."),
  category: z.string().trim().max(32).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CardholderFormInput = z.input<typeof cardholderSchema>;
export type CreateCardFormInput = z.infer<typeof createCardSchema>;
export type UpdateCardFormInput = z.infer<typeof updateCardSchema>;
export type SimulateFormInput = z.infer<typeof simulateSchema>;
