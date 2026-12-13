export type AcademyTrack =
  | "Launch & First Sale"
  | "Operations & Fulfillment"
  | "Growth & Repeat Sales";

import { CONFIG } from "@/lib/config";

export interface AcademyLesson {
  id: string;
  track: AcademyTrack;
  readTime: string;
  title: string;
  summary: string;
  keyTakeaways: string[];
  actionChecklist: string[];
  cta: {
    label: string;
    href: string;
  };
}

export const ACADEMY_LESSONS: AcademyLesson[] = [
  {
    id: "launch-trust-storefront",
    track: "Launch & First Sale",
    readTime: "2 min",
    title: "Build a storefront Nigerian buyers trust in 5 minutes",
    summary: "First-time buyers check three things before sending a bank transfer: clarity, policy, and contact.",
    keyTakeaways: [
      "A clear store description and real WhatsApp number remove the biggest hesitation for new buyers.",
      "Publishing a fair 48-hour return policy builds instant credibility compared to 'no refunds' bios.",
      "Only list categories you actually stock so your shop looks intentional and complete.",
    ],
    actionChecklist: [
      "Add your store description, city/state, and WhatsApp number in Profile Settings.",
      "Review and save your Return Policy in Storefront Hub.",
      "Pick a storefront template that matches your niche (Fashion, Electronics, Food, or Universal).",
    ],
    cta: {
      label: "Open Storefront Hub",
      href: "/storefront",
    },
  },
  {
    id: "phone-product-photos",
    track: "Launch & First Sale",
    readTime: "3 min",
    title: "Shoot crisp product photos with just your phone",
    summary: "You don't need a studio — daylight and a clean background double conversion.",
    keyTakeaways: [
      "Shoot near a window or outdoors in morning/late-afternoon daylight; avoid harsh yellow indoor bulbs.",
      "Use a plain wall, bedsheet, or neutral table so the product stands out in the 2-column grid.",
      "Upload at least 2–3 angles (front, close-up texture, and size reference) plus variant photos.",
    ],
    actionChecklist: [
      "Wipe your phone camera lens before every shoot.",
      "Take 3 clear photos of your top-selling item in natural daylight.",
      "Upload them to Inventory with accurate stock count and your own category.",
    ],
    cta: {
      label: "Add a Product",
      href: "/inventory",
    },
  },
  {
    id: "whatsapp-status-flyer-playbook",
    track: "Launch & First Sale",
    readTime: "2 min",
    title: "Turn WhatsApp Status views into direct checkout orders",
    summary: "Stop answering 'how much?' 40 times a day — send viewers straight to your link.",
    keyTakeaways: [
      "Posting 'DM for price' loses impatient buyers; showing the price and link filters for serious shoppers.",
      "Ondar generates a 9:16 Status Flyer with your product photo, price, and scannable QR code.",
      "Always post your store link right below the flyer so mobile viewers can tap in one second.",
    ],
    actionChecklist: [
      "Open Storefront Hub or any product page and download your 9:16 Status Flyer.",
      "Post 2–3 slides max on WhatsApp Status and Instagram Stories with your store link.",
      "Pin your store link in your Instagram and TikTok bio.",
    ],
    cta: {
      label: "Get Your 9:16 QR Flyer",
      href: "/storefront",
    },
  },
  {
    id: "delivery-pricing-nigeria",
    track: "Operations & Fulfillment",
    readTime: "3 min",
    title: "How to price Lagos & interstate delivery without losing profit",
    summary: "Stop absorbing dispatch rider surprises out of your product margin.",
    keyTakeaways: [
      "Set a realistic statewide base rate, then add area overrides for farther zones (e.g. Ikeja vs Ajah/Sangotedo).",
      "Offer Customer Pickup if you have a shop or safe meetup spot — buyers love saving on dispatch.",
      "Keep your pickup street address private; Ondar reveals it only after payment is confirmed.",
    ],
    actionChecklist: [
      "Configure your State base rate and top 5 delivery areas in Shipping Settings.",
      "Enable Customer Pickup with clear instructions if applicable.",
    ],
    cta: {
      label: "Configure Shipping Rates",
      href: "/settings/shipping",
    },
  },
  {
    id: "avoid-overselling-variants",
    track: "Operations & Fulfillment",
    readTime: "2 min",
    title: "Use variants & stock holds to avoid overselling",
    summary: "Let Ondar reserve stock automatically while buyers complete bank transfers.",
    keyTakeaways: [
      `When two buyers want the last Size M, Ondar's ${CONFIG.HOLD_HOURS}-hour stock reservation helps prevent double-selling.`,
      "Set a low-stock threshold on fast-moving items so you get an in-app alert before hitting zero.",
      "Always record walk-in or WhatsApp DM sales in Ondar so your online stock stays accurate.",
    ],
    actionChecklist: [
      "Add size/colour variants to multi-option products in Inventory.",
      "Record offline sales via Orders → Record Sale.",
    ],
    cta: {
      label: "Manage Inventory",
      href: "/inventory",
    },
  },
  {
    id: "bank-transfer-handoff",
    track: "Operations & Fulfillment",
    readTime: "2 min",
    title: "Confirm bank transfers fast & keep buyers updated",
    summary: "A smooth confirmation flow turns nervous first-time buyers into loyal fans.",
    keyTakeaways: [
      "Buyers enter their sender name at checkout and send their receipt directly to your WhatsApp.",
      "Check your bank alert, then open Orders → Needs Attention and tap 'Confirm Payment Received'.",
      "Reshare the buyer's live tracking link on WhatsApp when you hand the parcel to your rider.",
    ],
    actionChecklist: [
      "Check Orders → Needs Attention daily for incoming transfers.",
      "Mark orders Completed once delivered so buyers can leave a verified 5-star review.",
    ],
    cta: {
      label: "Open Orders",
      href: "/orders",
    },
  },
  {
    id: "flash-sale-countdown",
    track: "Growth & Repeat Sales",
    readTime: "2 min",
    title: "Run a 24-hour Flash Sale with a live countdown timer",
    summary: "Urgency gets undecided shoppers to check out today instead of 'next week'.",
    keyTakeaways: [
      "An Auto Flash Sale applies automatically at checkout — buyers don't even need to type a code.",
      "Setting an expiry date & time puts a live ticking countdown banner across your entire storefront.",
      "Pair a 24-hour flash sale with a Free Delivery threshold to lift your average order value.",
    ],
    actionChecklist: [
      "Go to Promos & Flash Sales and create a 24–48 hour Auto Flash Sale.",
      "Share your store link on WhatsApp Status while the countdown timer is live.",
    ],
    cta: {
      label: "Launch a Flash Sale",
      href: "/settings/promos",
    },
  },
  {
    id: "free-delivery-promos",
    track: "Growth & Repeat Sales",
    readTime: "2 min",
    title: "Use Free Delivery codes & minimum spend to grow order size",
    summary: "Nigerian buyers often prefer 'Free Delivery' over '10% off' — here is how to make it profitable.",
    keyTakeaways: [
      "Set a minimum order amount (e.g. ₦35,000+) on your Free Delivery code so your margin covers dispatch.",
      "Limit welcome codes to 1 use per customer to prevent repeat abuse.",
      "Use ?promo=CODE links in your Instagram bio so the discount applies automatically at checkout.",
    ],
    actionChecklist: [
      "Create a FREE_SHIPPING promo with a minimum order threshold.",
      "Copy the auto-apply link (?promo=...) and share it with your audience.",
    ],
    cta: {
      label: "Create Free Delivery Code",
      href: "/settings/promos",
    },
  },
  {
    id: "crm-repeat-buyers",
    track: "Growth & Repeat Sales",
    readTime: "3 min",
    title: "Win back past buyers using CRM segments & verified reviews",
    summary: "Selling to someone who already trusts you takes far less effort than finding a new customer.",
    keyTakeaways: [
      "Check your At-Risk segment in Customers for buyers who haven't ordered in 45+ days.",
      "Tag wholesale buyers, VIPs, or preferred sizes in private notes so every follow-up feels personal.",
      "Use the 1-tap WhatsApp composer to send a personalized note with an active promo link attached.",
    ],
    actionChecklist: [
      "Open Customers and filter by VIP or At-Risk.",
      "Send 5 past buyers a quick check-in message with an auto-apply promo link.",
    ],
    cta: {
      label: "Open Customers CRM",
      href: "/customers",
    },
  },
];
