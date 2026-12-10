export const NIGERIAN_STATES = [
  "Abia",
  "Adamawa",
  "Akwa Ibom",
  "Anambra",
  "Bauchi",
  "Bayelsa",
  "Benue",
  "Borno",
  "Cross River",
  "Delta",
  "Ebonyi",
  "Edo",
  "Ekiti",
  "Enugu",
  "FCT - Abuja",
  "Gombe",
  "Imo",
  "Jigawa",
  "Kaduna",
  "Kano",
  "Katsina",
  "Kebbi",
  "Kogi",
  "Kwara",
  "Lagos",
  "Nasarawa",
  "Niger",
  "Ogun",
  "Ondo",
  "Osun",
  "Oyo",
  "Plateau",
  "Rivers",
  "Sokoto",
  "Taraba",
  "Yobe",
  "Zamfara",
];

export const ONDAR_SUPPORT_RAW_PHONE = "07070911530";
export const ONDAR_SUPPORT_WHATSAPP =
  (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP_NUMBER || "2347070911530").replace(/\D/g, "") ||
  "2347070911530";
export const ONDAR_SUPPORT_DISPLAY_PHONE = "+234 707 091 1530";
export const ONDAR_SUPPORT_EMAIL = "support@ondar.ng";

export function getSupportWhatsappUrl(message = "Hi Ondar support, I need help setting up my store."): string {
  const digits =
    (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP_NUMBER || ONDAR_SUPPORT_WHATSAPP).replace(/\D/g, "") ||
    "2347070911530";
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
