/**
 * Single source of truth for club data used across Training, Impressum,
 * Datenschutz and the footer.
 *
 * TODO: every value marked PLACEHOLDER must be replaced with real data
 * before the site goes public — the Impressum is a legal requirement.
 */

export const club = {
  name: "Boxclub Lustenau",

  /** Exact registered Vereinsname. TODO: confirm once the Verein is registered. */
  legalName: "Boxclub Lustenau",

  /** TODO: ZVR-Zahl from the Zentrales Vereinsregister. */
  zvr: "PLACEHOLDER",

  /** Vereinsbehörde for Lustenau (Bezirk Dornbirn). */
  authority: "Bezirkshauptmannschaft Dornbirn",

  /** TODO: name of the Obmann / vertretungsbefugte Person. */
  chairperson: "Hannes Klocker",

  email: "boxclublustenau@protonmail.com",

  /** TODO: club phone number, or leave empty to hide it. */
  phone: "",

  purpose:
    "Förderung des Boxsports in Lustenau – Breitensport, Jugendarbeit und Wettkampfbetrieb.",

  address: {
    /** TODO: real training location. */
    street: "Hasenfeldstrasse 12",
    postalCode: "6890",
    city: "Lustenau",
    country: "Österreich",
  },

  /** TODO: coordinates of the training location (currently Lustenau centre). */
  coords: { lat: 47.41666612133472, lng: 9.658312677246679 },
} as const;

export const addressLines = [
  club.address.street,
  `${club.address.postalCode} ${club.address.city}`,
  club.address.country,
];

export type Session = {
  group: string;
  days: string;
  time: string;
  note?: string;
};

/** TODO: replace with the real training times. */
export const schedule: Session[] = [
  { group: "Kinder", days: "Mo & Mi", time: "17:00 – 18:15", note: "6 – 12 Jahre" },
  { group: "Jugend", days: "Mo & Mi", time: "18:15 – 19:45", note: "13 – 17 Jahre" },
  { group: "Erwachsene", days: "Di & Do", time: "19:00 – 21:00" },
  { group: "Fitnessboxen", days: "Fr", time: "18:00 – 19:30", note: "ohne Sparring" },
  { group: "Wettkampftraining", days: "Sa", time: "10:00 – 12:00", note: "nach Absprache" },
];
