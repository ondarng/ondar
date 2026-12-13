import { CONFIG } from "@/lib/config";

export interface HelpArticle {
  id: string;
  category: "Account & Login" | "Products" | "Payments" | "Orders & Shipping" | "Promos & CRM";
  title: string;
  summary: string;
  steps: string[];
  tip?: string;
}

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: "signup-create-shop",
    category: "Account & Login",
    title: "How to create your Ondar shop in 3 minutes",
    summary: "Step-by-step guide to signing up and publishing your storefront link.",
    steps: [
      "Go to the Sign Up page and register with your email and password, or tap Continue with Google.",
      "Enter your business name and pick your unique store link (e.g. yourbrand.ondar.ng).",
      "Add your WhatsApp number, city/state, and bank account details so buyers know where to transfer.",
      "Add your first product (photo, price, and stock count) to make your storefront live immediately.",
    ],
    tip: "If your preferred store slug is already taken, try adding 'ng', 'shop', or your city (e.g. yourbrandng).",
  },
  {
    id: "login-troubleshoot",
    category: "Account & Login",
    title: "Can't sign in or forgot your password?",
    summary: "How to recover access if your password isn't working or you signed up with Google.",
    steps: [
      "If you originally signed up using Continue with Google, tap Continue with Google on the Login screen instead of typing a password.",
      "If you signed up with email and password, tap Forgot password on the Login screen and enter your email address.",
      "Check your inbox (and Spam/Promotions folder) for the password reset link.",
      "Make sure there are no extra spaces before or after your email address.",
    ],
  },
  {
    id: "after-14-day-trial",
    category: "Account & Login",
    title: "What happens after my 14-day trial?",
    summary: "Keep your store live for ₦1,500/month by bank transfer with zero sales commission.",
    steps: [
      `After your ${CONFIG.TRIAL_DAYS}-day free trial ends, you get a ${CONFIG.GRACE_DAYS}-day grace period where your store stays open.`,
      `To keep taking storefront orders, transfer ₦${CONFIG.FOUNDING_PRICE_NAIRA.toLocaleString("en-NG")} to the Ondar account shown on your dashboard banner and tap "I've paid" to confirm on WhatsApp.`,
      "Founding members keep the ₦1,500/month rate for 6 months with no commission on sales.",
    ],
  },
  {
    id: "store-paused",
    category: "Account & Login",
    title: "My store is paused",
    summary: "Why new storefront orders pause after the grace period and how to reopen immediately.",
    steps: [
      "If your trial and 3-day grace period end without renewal, visitors see a notice that the store is temporarily not accepting new orders.",
      "You can still log in, view all existing orders, manage your Debt Book, and export your customer or order data at any time.",
      "Send your monthly transfer using the banner details on your dashboard and message support on WhatsApp to reactivate your storefront.",
    ],
  },
  {
    id: "slug-unavailable",
    category: "Account & Login",
    title: "Why does my store link say unavailable?",
    summary: "Understanding store link (slug) rules and how to pick a clean URL.",
    steps: [
      "Store links only allow lowercase letters, numbers, and hyphens (no spaces or special symbols).",
      "Each store link on Ondar is unique across all merchants.",
      "You can pick a short, memorable variation like brandname-ng or shopbrandname.",
    ],
  },
  {
    id: "products-categories",
    category: "Products",
    title: "Adding products, variants & your own categories",
    summary: "How to list items with sizes/colours and organize your shop with custom categories.",
    steps: [
      "Open Inventory and tap + Add Product.",
      "Add clear product photos, name, selling price (₦), and stock quantity.",
      "Under Optional Details, type any category name you want for your shop (e.g. 2-Piece Sets, Wigs, Skincare). Ondar never forces fake preset categories.",
      "If your item has sizes or colours, add Variants so stock is tracked accurately per option.",
    ],
  },
  {
    id: "bank-transfer-payments",
    category: "Payments",
    title: "How bank transfer checkout & WhatsApp proof work",
    summary: "Buyers pay straight to your bank account — Ondar holds zero funds.",
    steps: [
      "At checkout, buyers see your bank name, account number, and account name.",
      "Once they transfer, they enter their sender name and tap 'I have sent the payment'.",
      `Ondar locks the stock for ${CONFIG.HOLD_HOURS} hours and opens their WhatsApp to send the transfer receipt directly to your WhatsApp.`,
      "Verify the credit alert in your bank app, then open Orders → Needs Attention and tap 'Confirm Payment Received'.",
    ],
    tip: "Ondar never holds or takes a cut from your bank transfer sales.",
  },
  {
    id: "confirm-payment-orders",
    category: "Orders & Shipping",
    title: "Confirming payments, shipping & resharing tracking links",
    summary: "Manage orders from awaiting payment to completed delivery.",
    steps: [
      "Go to Orders → Needs Attention to see orders awaiting payment confirmation or flagged for review.",
      "Tap an order and click 'Confirm Payment Received' once you see the credit alert.",
      "Use 'Copy tracking link' or 'Send on WhatsApp' anytime to share the buyer's live order tracking page.",
      "Once delivered or picked up, mark the order Completed.",
    ],
  },
  {
    id: "shipping-pickup",
    category: "Orders & Shipping",
    title: "Setting up delivery rates & customer pickup",
    summary: "Configure state/area delivery pricing and pickup instructions.",
    steps: [
      "Open More → Shipping & Delivery to set statewide flat rates or specific area overrides (e.g. Ikeja, Lekki, Abuja).",
      "Enable Customer Pickup if buyers can collect orders in person, and add clear pickup instructions.",
      "Your pickup street address is kept private and only revealed to the buyer after payment is confirmed.",
    ],
  },
  {
    id: "verified-reviews",
    category: "Orders & Shipping",
    title: "How Verified Buyer 5-star reviews work",
    summary: "Collect authentic reviews from completed orders and toggle visibility anytime.",
    steps: [
      "Once you mark an order Completed, the buyer's tracking link unlocks a 5-star rating and review form.",
      "Go to More → Storefront Hub → Reviews to read customer reviews and post public replies.",
      "You can turn 'Show customer reviews' ON or OFF anytime from that same screen.",
    ],
  },
  {
    id: "promos-timers",
    category: "Promos & CRM",
    title: "Creating promo codes, free delivery & countdown timers",
    summary: "Run percentage/Naira discounts, free shipping, or automatic flash sales.",
    steps: [
      "Open More → Coupons & Discounts and tap 'New promo'.",
      "Choose Promo Code (e.g. SAVE10) or Auto Flash Sale (applies automatically with no code needed).",
      "Pick % Off, ₦ Off, or Free Delivery, and optionally restrict to a category, specific products, or 1 use per customer.",
      "Add an expiry date and time to automatically show a live countdown timer banner across your storefront.",
    ],
  },
  {
    id: "crm-flyers",
    category: "Promos & CRM",
    title: "Using Customer CRM & 9:16 Status Flyers",
    summary: "Retain repeat buyers and promote your store on WhatsApp Status & Instagram.",
    steps: [
      "Open More → Customers to filter buyers by VIP, Repeat, At-Risk, or custom tags, add private notes, or export CSV.",
      "Tap WhatsApp on any customer card to attach an active auto-apply promo link (?promo=CODE) in one tap.",
      "From Storefront Hub (or any product page), download a 9:16 WhatsApp Status / Story flyer with your store's scannable QR code.",
    ],
  },
];
