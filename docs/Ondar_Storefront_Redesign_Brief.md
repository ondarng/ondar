# Ondar Storefront — UI Redesign Brief (For Prototype Developer)

## 1. What Ondar Is & Who Uses This Storefront
Ondar powers storefronts for **one-man Nigerian Instagram & WhatsApp merchants** (fashion, beauty, accessories, gadgets, food).
- **Target buyer device:** Mobile-first (`375px–440px` width primary, scales cleanly to desktop).
- **Network reality:** Buyers often open links from Instagram/WhatsApp DMs on slow 3G/4G mobile data. Keep the UI clean, fast, breathable, and uncluttered.
- **Core Goal of the Redesign:** Make a solo vendor's storefront look as trustworthy and high-converting as a top boutique brand—so cold DM/Status buyers feel safe transferring money directly to the vendor's bank account.

---

## 2. Non-Negotiable Product & Business Rules
Your HTML prototype **must** reflect these exact Ondar rules:
1. **Primary Payment Method = Direct Bank Transfer + WhatsApp Proof:**
   - Buyers transfer directly to the merchant's bank account (no escrow, no card required).
   - After transferring, the buyer enters their sender account name (optional) and taps **"I have sent the payment"**, which opens WhatsApp with a pre-filled receipt message.
2. **6-Hour Stock Hold:**
   - The moment a buyer places an order, stock is atomically reserved for **6 hours** (`06:00:00` countdown).
   - Unpaid orders auto-release after 6 hours.
3. **0% Platform Fee / Zero Hidden Charges:**
   - Do not show platform/service fees to buyers.
4. **Product Images Must Never Be Cropped:**
   - Nigerian vendors upload tall portrait, square, and wide photos. Use `object-fit: contain` (or a clean framed stage) so the full item is always visible.
5. **Nigerian Phone Formatting (`+234`):**
   - Phone inputs should show a `🇳🇬 +234` prefix and normalize `0803...` / `803...` cleanly to `+234 803 123 4567` (never showing a leading `0` after `+234`).

---

## 3. Screens & Flows to Include in the Prototype

### Screen 1: Storefront Catalog (`/s/[slug]`)
- **Top Announcement Bar (optional):** Scrolling marquee bar at the very top (e.g., *"🎄 Xmas Sale: Free Lagos delivery on orders over ₦30,000!"*).
- **Active Promo Banner (optional):** Shows auto-applied discounts or promo code + countdown timer.
- **Store Header:** Merchant logo (or initials badge), Business Name, Location (`City, State`), `@handle`, short tagline/bio, and quick **Cart/Bag** icon with item count badge.
- **Social Links:** Clickable pills/icons for WhatsApp, Instagram, X (Twitter), and TikTok.
- **Catalog Controls:** Search bar + Category filter pills (`All`, `Bags`, `Clothing`, etc.).
- **Product Grid (2-column on mobile):**
  - Uncropped product image (`object-fit: contain` on a soft neutral card background)
  - Optional status tag (`Only 3 left`, `Out of stock`, `Pre-order`)
  - Product name + bold `₦` price
  - Quick **Add to Bag** button (clamped to available stock)
- **Floating Bag Bar / Floating WhatsApp Button:**
  - Sticky bottom bar showing `X items · ₦Total` + **View Bag / Checkout →** when the bag is non-empty.
- **Storefront Footer:** Return policy link (`/policies`), store location, and subtle *"Powered by ondar."* badge.

---

### Screen 2: Product Detail Page (`/s/[slug]/p/[productSlug]`)
- **Image Gallery:** Large uncropped product photo + thumbnail switcher if multiple images exist.
- **Product Info:** Name, `₦` price, stock availability indicator (`In stock`, `Only X left`, or `Sold out`), and product description.
- **Variant Selector (if product has variants):** e.g., `Size: S / M / L`, `Color: Black / Sand`, updating price & stock live.
- **Quantity Stepper (`−` / `+`):** Clamped to available stock.
- **Primary Actions:**
  - **Add to Bag**
  - **Buy Now** (goes straight to checkout with just that item)
- **Share Product:** Modal/action letting **both merchants and visitors** share the product by **Link** (Copy / WhatsApp) OR **Image Flyer**.

---

### Screen 3: Shopping Bag (`/s/[slug]/cart`)
- **Item List:** Each item shows thumbnail, name, variant, unit/line price (`₦`), **`−` / `+` quantity buttons**, and a clear **Remove (trash)** button.
- **Delivery/Pickup Preview:** Shows merchant's city/state delivery summary.
- **Totals & CTA:** Subtotal + **"Continue to Checkout"** button (plus **"Browse Store"** empty state when empty).

---

### Screen 4: Checkout (`/s/[slug]/checkout`)
Keep the **3-step breathable flow** (do **not** cram everything onto one dense screen), optimized for speed:
- **Step 1 — Delivery & Customer Details:**
  - *Order Summary* (compact list of items with `−` / `+` / **Remove** for cart items)
  - *Full Name* + *Phone Number* (`🇳🇬 +234` prefix, live `Saved as +234 ...` hint)
  - *Email* collapsed behind `+ Add email for receipt (optional)`
  - *Fulfilment Toggle:* **Delivery** vs **Pickup**
    - If Delivery: State dropdown + Delivery Area selector (with fee & ETA) + Street Address + optional Delivery Instructions
    - If Pickup: Shows pickup city/area + note that exact address is revealed after payment
  - *Returning-buyer autofill:* Remember buyer's details locally for repeat visits.
- **Step 2 — Review Order:**
  - *Important:* Keep this review step intact.
  - Promo code input + **Apply** button (supports `%`, fixed `₦`, and Free Delivery promos)
  - Final itemized breakdown: Subtotal, Promo Discount, Delivery Fee, **Total (`₦`)**
  - Customer & Delivery summary + **"Edit details"** link
  - **"Place Order & Reserve Stock (6h)"** CTA
- **Step 3 — Bank Transfer Payment:**
  - **6-Hour Stock Hold Countdown Card** (`Stock reserved · 5h 59m remaining`)
  - **Exact Amount to Transfer (`₦`)**
  - **Merchant Bank Card:** Bank Name, Account Name, Account Number with **1-Tap Copy** button
  - **Sender Name Input** (optional, helps vendor match bank alert)
  - **"I have sent the payment"** button → locks claim, shows confirmation, and opens **WhatsApp** with pre-filled Order # + Amount + Sender Name.
- **Special Checkout Mode — Custom DM Checkout Link (`?custom=TOKEN`):**
  - Triggered when a vendor negotiates in WhatsApp/IG DMs and sends a private 24h link.
  - Shows **"Exclusive Negotiated Offer"** badge + Merchant's **Seller Note** + locked agreed price(s).
  - Also needs **Expired** (with WhatsApp CTA to request a new link), **Already Used**, and **Not Found** states.

---

### Screen 5: Customer Order Tracking & Receipt (`/s/[slug]/order/[token]`)
- **Merchant Header:** Merchant Logo + Business Name.
- **Order Status Hero & Timeline:**
  - States: `Awaiting Payment` → `Payment Claimed` → `Preparing / Packaging` → `Out for Delivery` (or `Ready for Pickup`) → `Completed` (or `Cancelled`).
- **Payment Section:** If unpaid, still shows the Bank Transfer details + **"I have sent the payment"** option.
- **Receipt Breakdown:** Order `#OND-XXXX`, items, subtotal, discount, delivery, total, and customer review prompt once completed.

---

## 4. What NOT to Include in the Prototype
- No card/Paystack checkout dependency (bank transfer + WhatsApp proof is the live flow).
- No rider assignment or live GPS map tracking.
- No customer login/account creation wall before checkout (guest checkout only).

---

## 5. Deliverable Format
- A single **self-contained `.html` file** (vanilla HTML/CSS/JS, no build step or external framework dependencies) that runs by double-clicking in any browser.
- Include realistic Nigerian store sample data (e.g., Lagos fashion/accessories brand, ₦ prices, Nigerian areas like Ikeja/Lekki/Yaba/Surulere) and interactive Bag, Checkout, Promo, and Bank Transfer states.
