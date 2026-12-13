"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Truck,
  X,
} from "lucide-react";
import { StorefrontFooter } from "./StorefrontFooter";
import { ProductShareModal } from "./ProductShareModal";
import { StorefrontSocialLinks } from "../StorefrontSocialLinks";
import { StorefrontFloatingWhatsapp } from "../StorefrontFloatingWhatsapp";
import { CONFIG } from "@/lib/config";
import { StorefrontPromoBanner } from "../StorefrontPromoBanner";
import { StorefrontReviewsSection } from "../StorefrontReviewsSection";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import {
  formatNigerianDisplayPhone,
  formatNigerianInputSubscriber,
  formatToWhatsappNumber,
  validateAndNormalizeCustomerPhone,
} from "@/lib/phone";
import { ShippingStateRate } from "@/lib/shipping";
import { CartItem, CartProvider, useCart } from "@/context/StorefrontCartContext";

export interface CatalogProduct {
  id: string;
  name: string;
  slug: string;
  priceKobo: string;
  category: string | null;
  description: string | null;
  stockOnHand: number;
  stockReserved: number;
  trackStock: boolean;
  isOutOfStockManual: boolean;
  isPreorder?: boolean;
  preorderNote?: string | null;
  lowStockThreshold: number | null;
  images: { url: string }[];
  variants: {
    id: string;
    title: string;
    priceKobo: string | null;
    stockOnHand: number;
    stockReserved: number;
    options: any;
  }[];
}

interface BankDetails {
  bankName: string;
  accountNumber: string;
  accountName: string;
}

interface AppliedPromoState {
  code: string;
  label: string;
  discountKobo: number;
  freeShipping: boolean;
  isAutomatic?: boolean;
  pendingBag?: boolean;
}

interface PlacedOrderState {
  orderId: string;
  orderNumber: number;
  publicToken: string;
  totalKobo: number;
  subtotalKobo: number;
  discountKobo: number;
  deliveryFeeKobo: number;
  items: CartItem[];
  bankDetails: BankDetails | null;
  customerName: string;
  customerPhoneDisplay: string;
  deliverySummary: string;
}

interface StorefrontCatalogClientProps {
  businessName: string;
  storeSlug: string;
  description?: string | null;
  announcementText?: string | null;
  showOpenStatus?: boolean;
  dispatchNote?: string | null;
  logoUrl?: string | null;
  city?: string;
  state?: string;
  pickupAddress?: string | null;
  whatsappNumber?: string;
  phoneNumber?: string;
  instagram?: string | null;
  tiktok?: string | null;
  twitter?: string | null;
  returnPolicy?: string | null;
  deliveryCoverage?: string | null;
  deliveryEnabled?: boolean;
  pickupEnabled?: boolean;
  shippingRates?: ShippingStateRate[];
  initialBankDetails?: BankDetails | null;
  products: CatalogProduct[];
  previewTemplate?: string;
}

type ActiveSheet = null | "product" | "bag" | "details" | "review" | "pay" | "done";

interface DeliveryAreaChoice {
  name: string;
  deliveryName: string;
  feeKobo: number;
  isFree: boolean;
  estimatedDelivery?: string | null;
}

function isProductOutOfStock(p: CatalogProduct): boolean {
  const availableStock = p.stockOnHand - p.stockReserved;
  const isPreorder = Boolean(p.isPreorder);
  return !isPreorder && (p.isOutOfStockManual || (p.trackStock && availableStock <= 0));
}

function formatHoldTimer(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatKoboToNaira(kobo: number): string {
  return Math.max(0, Math.round(kobo / 100)).toLocaleString("en-NG");
}

function StorefrontCatalogInner({
  businessName,
  storeSlug,
  description,
  announcementText,
  showOpenStatus = false,
  dispatchNote = null,
  logoUrl,
  city = "Lagos",
  state = "Lagos",
  pickupAddress,
  whatsappNumber,
  phoneNumber,
  instagram,
  tiktok,
  twitter,
  returnPolicy,
  deliveryEnabled = true,
  pickupEnabled = false,
  shippingRates = [],
  initialBankDetails = null,
  products,
  previewTemplate,
}: StorefrontCatalogClientProps) {
  const {
    items,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    totalCount,
    subtotalKobo,
    subtotalNaira,
    isLoaded,
  } = useCart();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Product detail bottom-sheet state
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null);
  const [productImageIdx, setProductImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [productQty, setProductQty] = useState(1);
  const [shareProduct, setShareProduct] = useState<CatalogProduct | null>(null);

  // Promo code state (shared across browsing bar, bag sheet, and delivery sheet)
  const [promoInput, setPromoInput] = useState("");
  const [browsePromoExpanded, setBrowsePromoExpanded] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromoState | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);
  const [promoBootstrapped, setPromoBootstrapped] = useState(false);

  // Delivery & customer details sheet state
  const isDeliveryAvailable = Boolean(deliveryEnabled);
  const isPickupAvailable = Boolean(pickupEnabled);
  const [deliveryType, setDeliveryType] = useState<"delivery" | "pickup">(
    isDeliveryAvailable ? "delivery" : isPickupAvailable ? "pickup" : "delivery"
  );
  const hasRealRates = shippingRates.length > 0;
  const availableStates = useMemo(() => {
    if (hasRealRates) {
      const unique = Array.from(new Set(shippingRates.map((r) => r.state)));
      if (unique.length > 0) return unique;
    }
    return [state || "Lagos"];
  }, [hasRealRates, shippingRates, state]);

  const [selectedState, setSelectedState] = useState<string>(() => availableStates[0] || state || "Lagos");
  const [selectedArea, setSelectedArea] = useState<string>("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Order placement & payment sheet state
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrderState | null>(null);
  const [holdSecondsLeft, setHoldSecondsLeft] = useState(CONFIG.HOLD_HOURS * 3600);
  const [senderName, setSenderName] = useState("");
  const [isClaimingPayment, setIsClaimingPayment] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const cleanSlug = (storeSlug || "").toLowerCase().trim();
  const cleanWhatsapp = formatToWhatsappNumber(whatsappNumber || phoneNumber);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2000);
  };

  // Load saved customer details from localStorage for repeat buyers
  useEffect(() => {
    try {
      const saved = localStorage.getItem("ondar_customer_info_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.fullName) setFullName(parsed.fullName);
        if (parsed.phone) setPhone(parsed.phone);
        if (parsed.email) setEmail(parsed.email);
        if (parsed.streetAddress) setStreetAddress(parsed.streetAddress);
      }
    } catch {
      // Ignore
    }
  }, []);

  // Close drawer on Escape key
  useEffect(() => {
    if (!activeSheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveSheet(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeSheet]);

  // Delivery area options for selectedState
  const areaChoices: DeliveryAreaChoice[] = useMemo(() => {
    if (hasRealRates) {
      const stateObj = shippingRates.find(
        (s) => s.state.toLowerCase() === selectedState.toLowerCase()
      );
      if (stateObj) {
        const list: DeliveryAreaChoice[] = [];
        stateObj.overrides.forEach((o) => {
          list.push({
            name: o.area,
            deliveryName: o.deliveryName,
            feeKobo: o.isFree ? 0 : o.feeKobo,
            isFree: o.isFree || o.feeKobo === 0,
            estimatedDelivery: o.estimatedDelivery,
          });
        });
        if (stateObj.feeKobo > 0 || stateObj.isFree || list.length === 0) {
          list.push({
            name: `Other areas in ${stateObj.state}`,
            deliveryName: stateObj.deliveryName,
            feeKobo: stateObj.isFree ? 0 : stateObj.feeKobo,
            isFree: stateObj.isFree || stateObj.feeKobo === 0,
            estimatedDelivery: stateObj.estimatedDelivery,
          });
        }
        return list;
      }
      return [];
    }

    const localCity = city || "Local";
    const localState = state || "Lagos";
    return [
      {
        name: `${localCity} & Environs`,
        deliveryName: "Standard Local Delivery",
        feeKobo: 200000,
        isFree: false,
        estimatedDelivery: "1–2 business days",
      },
      {
        name: `Other areas in ${localState}`,
        deliveryName: "State Delivery",
        feeKobo: 350000,
        isFree: false,
        estimatedDelivery: "2–3 business days",
      },
    ];
  }, [hasRealRates, shippingRates, selectedState, city, state]);

  useEffect(() => {
    if (areaChoices.length > 0 && !areaChoices.some((a) => a.name === selectedArea)) {
      setSelectedArea(areaChoices[0].name);
    }
  }, [areaChoices, selectedArea]);

  const activeAreaChoice = useMemo(
    () => areaChoices.find((a) => a.name === selectedArea) || areaChoices[0] || null,
    [areaChoices, selectedArea]
  );

  const rawDeliveryFeeKobo = useMemo(() => {
    if (deliveryType === "pickup") return 0;
    return activeAreaChoice ? activeAreaChoice.feeKobo : 0;
  }, [deliveryType, activeAreaChoice]);

  const discountKobo = useMemo(() => {
    if (!appliedPromo || appliedPromo.pendingBag) return 0;
    return Math.min(subtotalKobo, appliedPromo.discountKobo);
  }, [appliedPromo, subtotalKobo]);

  const effectiveDeliveryFeeKobo = useMemo(() => {
    if (deliveryType === "pickup") return 0;
    if (appliedPromo && !appliedPromo.pendingBag && appliedPromo.freeShipping) return 0;
    return rawDeliveryFeeKobo;
  }, [deliveryType, appliedPromo, rawDeliveryFeeKobo]);

  const orderTotalKobo = Math.max(0, subtotalKobo - discountKobo) + effectiveDeliveryFeeKobo;

  // Validate promo code against real backend
  const validatePromoCode = async (
    rawCode: string,
    opts: { silent?: boolean; isAutomatic?: boolean } = {}
  ) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      if (!opts.silent) setPromoError("Please enter a promo code.");
      return;
    }

    setIsValidatingPromo(true);
    if (!opts.silent) setPromoError(null);

    try {
      const res = await fetch("/api/promos/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeSlug: cleanSlug,
          code,
          subtotalKobo,
          deliveryFeeKobo: rawDeliveryFeeKobo,
          customerPhone: phone.trim() || undefined,
          customerEmail: email.trim() || undefined,
          items: items.map((it) => ({
            productId: it.productId,
            lineTotalKobo: Math.max(0, Number(it.priceKobo || 0)) * (Number(it.quantity) || 1),
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.valid) {
        setAppliedPromo({
          code: data.code,
          label: data.label,
          discountKobo: Number(data.discountKobo || 0),
          freeShipping: Boolean(data.freeShipping),
          isAutomatic: opts.isAutomatic,
          pendingBag: false,
        });
        setPromoInput("");
        setPromoError(null);
        setBrowsePromoExpanded(false);
        try {
          sessionStorage.setItem(`ondar_promo_${cleanSlug}`, data.code);
        } catch {
          // Ignore
        }
        if (!opts.silent) {
          showToast(`Promo ${data.code} applied (${data.label})`);
        }
      } else if (subtotalKobo === 0 && res.status !== 404) {
        // Code exists on store, customer just hasn't added items to meet min subtotal/category yet
        setAppliedPromo({
          code,
          label: data.error || "Applies once eligible items are in your bag",
          discountKobo: 0,
          freeShipping: false,
          isAutomatic: opts.isAutomatic,
          pendingBag: true,
        });
        setPromoInput("");
        setPromoError(null);
        setBrowsePromoExpanded(false);
        try {
          sessionStorage.setItem(`ondar_promo_${cleanSlug}`, code);
        } catch {
          // Ignore
        }
        if (!opts.silent) {
          showToast(`Code ${code} saved — add items to your bag!`);
        }
      } else {
        if (opts.silent) {
          setAppliedPromo(null);
        } else {
          setPromoError(data.error || "Invalid promo code.");
        }
      }
    } catch {
      if (!opts.silent) setPromoError("Could not verify promo code. Try again.");
    } finally {
      setIsValidatingPromo(false);
    }
  };

  // Bootstrap promo from sessionStorage / ?promo=CODE / active automatic store promo
  useEffect(() => {
    if (!isLoaded || promoBootstrapped) return;
    setPromoBootstrapped(true);

    let stored = "";
    try {
      const qs = new URLSearchParams(window.location.search);
      const urlPromo = qs.get("promo");
      if (urlPromo && urlPromo.trim()) {
        stored = urlPromo.trim().toUpperCase();
        sessionStorage.setItem(`ondar_promo_${cleanSlug}`, stored);
      } else {
        stored = sessionStorage.getItem(`ondar_promo_${cleanSlug}`) || "";
      }
    } catch {
      // Ignore
    }

    if (stored) {
      validatePromoCode(stored, { silent: true });
      return;
    }

    fetch(`/api/promos/active?storeSlug=${encodeURIComponent(cleanSlug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.promo?.isAutomatic && json.promo.code) {
          validatePromoCode(json.promo.code, { silent: true, isAutomatic: true });
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, promoBootstrapped, cleanSlug]);

  // Listen for "Apply CODE" click from StorefrontPromoBanner
  useEffect(() => {
    const handler = (e: Event) => {
      const code = (e as CustomEvent<string>).detail;
      if (code) {
        validatePromoCode(code, { silent: false });
      }
    };
    window.addEventListener("ondar-promo-saved", handler);
    return () => window.removeEventListener("ondar-promo-saved", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotalKobo, rawDeliveryFeeKobo, items]);

  // Re-evaluate applied or saved promo whenever bag items or delivery fee changes
  useEffect(() => {
    if (!isLoaded || !appliedPromo?.code) return;
    if (subtotalKobo > 0) {
      validatePromoCode(appliedPromo.code, {
        silent: true,
        isAutomatic: appliedPromo.isAutomatic,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotalKobo, rawDeliveryFeeKobo]);

  // Live 6-hour countdown timer while on Pay sheet
  useEffect(() => {
    if (activeSheet !== "pay" || !placedOrder) return;
    const id = window.setInterval(() => {
      setHoldSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSheet, placedOrder]);

  const initials = useMemo(() => {
    const parts = (businessName || "Store").trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return `${(businessName || "ST").slice(0, 2)}`.toUpperCase();
  }, [businessName]);

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => {
      const trimmed = p.category?.trim();
      if (trimmed) {
        const key = trimmed.toLowerCase();
        if (!map.has(key)) {
          map.set(key, trimmed);
        }
      }
    });
    if (map.size === 0) return ["All"];
    return ["All", ...Array.from(map.values())];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCategory =
        selectedCategory === "All" ||
        (p.category && p.category.toLowerCase() === selectedCategory.toLowerCase());

      const query = searchQuery.trim().toLowerCase();
      const matchSearch =
        !query ||
        p.name.toLowerCase().includes(query) ||
        (p.category && p.category.toLowerCase().includes(query)) ||
        (p.description && p.description.toLowerCase().includes(query));

      return matchCategory && matchSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  const featuredProduct = useMemo(() => {
    if (products.length === 0) return null;
    return products.find((p) => !isProductOutOfStock(p)) || products[0];
  }, [products]);

  const isSearchActive = searchQuery.trim().length > 0;
  const storeHomeUrl = previewTemplate
    ? `/s/${storeSlug}?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}`;

  const formattedPhonePreview = useMemo(() => {
    if (!phone.trim()) return "+234 803 123 4567";
    return formatNigerianDisplayPhone(phone);
  }, [phone]);

  const openProductSheet = (p: CatalogProduct) => {
    setSelectedProduct(p);
    setProductImageIdx(0);
    setSelectedVariantId(p.variants && p.variants.length > 0 ? p.variants[0].id : null);
    setProductQty(1);
    setActiveSheet("product");
  };

  const handleQuickAdd = (p: CatalogProduct) => {
    if (p.variants && p.variants.length > 0) {
      openProductSheet(p);
      return;
    }

    const availableStock = p.trackStock
      ? Math.max(0, p.stockOnHand - p.stockReserved)
      : 999;

    addItem(
      {
        id: p.id,
        productId: p.id,
        productName: p.name,
        productSlug: p.slug,
        imageUrl: p.images[0]?.url || "/sample-product.png",
        priceKobo: Number(p.priceKobo),
        availableStock,
      },
      1
    );

    setJustAddedId(p.id);
    showToast("Added to bag 🛍️");
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === p.id ? null : curr));
    }, 1400);
  };

  const handleAddFromProductSheet = () => {
    if (!selectedProduct) return;
    const hasVariants = selectedProduct.variants && selectedProduct.variants.length > 0;
    const chosenVariant = hasVariants
      ? selectedProduct.variants.find((v) => v.id === selectedVariantId) ||
        selectedProduct.variants[0]
      : null;

    const unitPriceKobo = chosenVariant?.priceKobo
      ? Number(chosenVariant.priceKobo)
      : Number(selectedProduct.priceKobo);

    const availableStock = chosenVariant
      ? Math.max(0, chosenVariant.stockOnHand - chosenVariant.stockReserved)
      : selectedProduct.trackStock
      ? Math.max(0, selectedProduct.stockOnHand - selectedProduct.stockReserved)
      : 999;

    const imgUrl =
      selectedProduct.images[productImageIdx]?.url ||
      selectedProduct.images[0]?.url ||
      "/sample-product.png";

    addItem(
      {
        id: chosenVariant ? `${selectedProduct.id}-${chosenVariant.id}` : selectedProduct.id,
        productId: selectedProduct.id,
        variantId: chosenVariant?.id,
        productName: selectedProduct.name,
        productSlug: selectedProduct.slug,
        imageUrl: imgUrl,
        priceKobo: unitPriceKobo,
        variantTitle: chosenVariant?.title,
        availableStock: Boolean(selectedProduct.isPreorder) ? 999 : availableStock,
      },
      productQty
    );

    setActiveSheet(null);
    showToast(`Added ${selectedProduct.name} to bag 🛍️`);
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoError(null);
    try {
      sessionStorage.removeItem(`ondar_promo_${cleanSlug}`);
    } catch {
      // Ignore
    }
  };

  const handleContinueToReview = () => {
    setFormError(null);
    if (items.length === 0) {
      setFormError("Your bag is empty.");
      return;
    }
    if (!fullName.trim()) {
      setFormError("Please enter your full name.");
      return;
    }
    const phoneCheck = validateAndNormalizeCustomerPhone(phone);
    if (!phoneCheck.isValid) {
      setFormError(phoneCheck.error || "Please enter a valid 10-digit phone number.");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError("Please enter a valid email address so we can send your order tracking link.");
      return;
    }
    if (deliveryType === "delivery") {
      if (!selectedArea) {
        setFormError("Please choose your delivery area.");
        return;
      }
      if (!streetAddress.trim()) {
        setFormError("Please enter your delivery street address.");
        return;
      }
    }

    try {
      localStorage.setItem(
        "ondar_customer_info_v1",
        JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          streetAddress: streetAddress.trim(),
        })
      );
    } catch {
      // Ignore
    }

    setActiveSheet("review");
  };

  const idempotencyKeyRef = useRef<string | null>(null);

  const handlePlaceOrder = async () => {
    if (isPlacingOrder) return;
    setFormError(null);
    const phoneCheck = validateAndNormalizeCustomerPhone(phone);
    if (!phoneCheck.isValid) {
      setFormError(phoneCheck.error || "Please enter a valid phone number.");
      setActiveSheet("details");
      return;
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `ord_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    }

    setIsPlacingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          storeSlug,
          customerName: fullName.trim(),
          customerPhone: phoneCheck.normalized || phone.trim(),
          customerEmail: email.trim() || undefined,
          deliveryType,
          deliveryState: deliveryType === "delivery" ? selectedState : undefined,
          deliveryArea: deliveryType === "delivery" ? selectedArea : undefined,
          deliveryAddress: deliveryType === "delivery" ? streetAddress.trim() : undefined,
          deliveryFeeKobo: effectiveDeliveryFeeKobo,
          processingFeeKobo: 0,
          paymentRoute: "BANK_TRANSFER",
          customerNote: orderNote.trim() || undefined,
          promoCode:
            appliedPromo && !appliedPromo.pendingBag ? appliedPromo.code : undefined,
          items: items.map((it) => ({
            productId: it.productId,
            variantId: it.variantId,
            name: it.productName,
            priceKobo: it.priceKobo,
            quantity: it.quantity,
          })),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(
          data.error || "Unable to place order. Please check your details and try again."
        );
        return;
      }

      const snapshotItems = items.map((it) => ({ ...it }));
      const resolvedTotal =
        data.totalKobo !== undefined ? Number(data.totalKobo) : orderTotalKobo;
      const resolvedSub =
        data.subtotalKobo !== undefined ? Number(data.subtotalKobo) : subtotalKobo;
      const resolvedDisc =
        data.discountKobo !== undefined ? Number(data.discountKobo) : discountKobo;
      const resolvedDel =
        data.deliveryFeeKobo !== undefined
          ? Number(data.deliveryFeeKobo)
          : effectiveDeliveryFeeKobo;

      setPlacedOrder({
        orderId: data.orderId,
        orderNumber: data.orderNumber || 1048,
        publicToken: data.publicToken || "",
        totalKobo: resolvedTotal,
        subtotalKobo: resolvedSub,
        discountKobo: resolvedDisc,
        deliveryFeeKobo: resolvedDel,
        items: snapshotItems,
        bankDetails: data.bankDetails || initialBankDetails,
        customerName: fullName.trim(),
        customerPhoneDisplay: formattedPhonePreview,
        deliverySummary:
          deliveryType === "delivery"
            ? `${streetAddress.trim()}, ${selectedArea}, ${selectedState}`
            : `Pickup · ${pickupAddress || `${city}, ${state}`}`,
      });

      setHoldSecondsLeft(CONFIG.HOLD_HOURS * 3600);
      clearCart();
      idempotencyKeyRef.current = null;
      handleRemovePromo();
      setActiveSheet("pay");
    } catch {
      setFormError("Network error placing order. Please try again.");
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const handleCopyText = (text: string, key: string, toastLabel: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(toastLabel);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2000);
    }
  };

  const openWhatsappReceipt = (order: PlacedOrderState) => {
    if (!cleanWhatsapp) {
      showToast("Order claim saved! Check your tracking link.");
      return;
    }
    const origin =
      typeof window !== "undefined" ? window.location.origin : `https://${storeSlug}.ondar.ng`;
    const trackingLink = order.publicToken
      ? `${origin}/s/${storeSlug}/order/${order.publicToken}`
      : "";
    const msg = [
      `Hi ${businessName}, I just transferred ₦${formatKoboToNaira(order.totalKobo)} for *Order #OND-${order.orderNumber}*.`,
      senderName.trim() ? `Sender Account Name: ${senderName.trim()}` : "",
      `Customer: ${order.customerName} (${order.customerPhoneDisplay})`,
      trackingLink ? `Order Link: ${trackingLink}` : "",
      `Attaching my transfer receipt screenshot below 👇`,
    ]
      .filter(Boolean)
      .join("\n");

    window.open(
      `https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleSentPayment = async () => {
    if (!placedOrder) return;
    setIsClaimingPayment(true);
    setFormError(null);
    try {
      const res = await fetch(`/api/orders/${placedOrder.orderId}/payment-sent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicToken: placedOrder.publicToken,
          senderName: senderName.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setActiveSheet("done");
      } else {
        setFormError(data.error || "Could not record payment claim. Please try again.");
      }
    } catch {
      setFormError("Network error reporting payment. Please try again.");
    } finally {
      setIsClaimingPayment(false);
    }
  };

  const hasBagBar = isLoaded && totalCount > 0 && activeSheet === null;

  // Shared Promo Box UI used inside Bag Sheet and Delivery Sheet
  const renderSheetPromoBox = () => (
    <div className="bg-white border border-[#ECE6DC] rounded-[18px] p-3.5 my-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[12px] font-extrabold text-[#14110F] flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-[#0B6B4B]" />
          Have a promo code?
        </span>
        <span className="text-[11px] text-[#8B847C]">Optional</span>
      </div>

      {appliedPromo ? (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#E8F8EF] border border-[#A7F3D0]">
          <div className="text-xs min-w-0">
            <span className="font-mono font-black text-[#0B6B4B]">{appliedPromo.code}</span>
            <span className="text-[#0B6B4B] font-semibold ml-1.5">
              ({appliedPromo.label})
            </span>
          </div>
          <button
            type="button"
            onClick={handleRemovePromo}
            className="text-[11px] font-extrabold text-[#E4572E] hover:underline cursor-pointer shrink-0"
          >
            Remove
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={promoInput}
              onChange={(e) => {
                setPromoInput(e.target.value.toUpperCase());
                if (promoError) setPromoError(null);
              }}
              placeholder="Enter promo code"
              className="flex-1 min-w-0 bg-[#FBF8F3] border border-[#ECE6DC] rounded-xl px-3 py-2.5 text-xs font-mono font-bold uppercase text-[#14110F] placeholder:font-sans placeholder:normal-case placeholder:font-normal placeholder:text-[#8B847C] focus:outline-none focus:border-[#0B6B4B]"
            />
            <button
              type="button"
              onClick={() => validatePromoCode(promoInput)}
              disabled={isValidatingPromo || !promoInput.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#14110F] hover:bg-[#2B2622] disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              {isValidatingPromo ? "..." : "Apply"}
            </button>
          </div>
          {promoError && (
            <p className="text-[11.5px] text-[#E4572E] font-semibold">{promoError}</p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#E9E4DA] text-[#14110F] antialiased selection:bg-[#0B6B4B]/20 selection:text-[#0B6B4B] flex justify-center">
      <div className="w-full max-w-[440px] bg-[#FBF8F3] min-h-screen relative flex flex-col shadow-[0_0_80px_rgba(0,0,0,0.12)] overflow-x-clip">
        {/* Top Announcement Marquee & Active Promo Banner (Inside .app above sticky header) */}
        <StorefrontPromoBanner
          storeSlug={storeSlug}
          announcementText={announcementText}
          inlineInShell
        />

        {/* Sticky Frosted Boutique Header */}
        <header className="sticky top-0 z-20 bg-[#FBF8F3]/90 backdrop-blur-md border-b border-[#ECE6DC] px-4 py-3 flex items-center justify-between gap-3">
          <Link href={storeHomeUrl} className="flex items-center gap-2.5 min-w-0">
            {logoUrl ? (
              <div className="w-[38px] h-[38px] rounded-xl overflow-hidden border border-[#ECE6DC] bg-white flex-shrink-0">
                <img
                  src={logoUrl}
                  alt={businessName}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-[38px] h-[38px] rounded-xl bg-gradient-to-br from-[#0B6B4B] to-[#12A06E] text-white flex items-center justify-center font-black text-sm tracking-wide flex-shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <b className="block text-[15px] font-extrabold tracking-tight text-[#14110F] truncate leading-tight">
                {businessName}
              </b>
              <small className="block text-[11px] font-medium text-[#8B847C] truncate mt-0.5">
                {[city, state].filter(Boolean).join(", ")} · @{storeSlug}
              </small>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setActiveSheet("bag")}
            aria-label={`Open bag (${totalCount} items)`}
            className="relative w-[42px] h-[42px] rounded-[14px] bg-[#14110F] text-white flex items-center justify-center flex-shrink-0 active:scale-92 transition-transform cursor-pointer"
          >
            <ShoppingBag className="w-[19px] h-[19px]" />
            {totalCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 rounded-full bg-[#E9B44C] text-[#14110F] text-[11px] font-black flex items-center justify-center shadow-xs">
                {totalCount}
              </span>
            )}
          </button>
        </header>

        <main className={`flex-1 flex flex-col ${hasBagBar ? "pb-24" : "pb-6"}`}>
          {/* Hero or Search Mode Header */}
          {isSearchActive ? (
            <div className="px-4 pt-4 pb-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="p-1.5 -ml-1.5 text-[#4A4540] hover:text-[#14110F] cursor-pointer"
                aria-label="Back to store"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="text-xl font-black text-[#14110F] tracking-tight">
                Search products
              </h1>
            </div>
          ) : (
            <section className="px-[18px] pt-[22px] pb-2">
              {showOpenStatus && (
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#0B6B4B]">
                  <span className="w-[7px] h-[7px] rounded-full bg-[#00A859] animate-pulse" />
                  <span>Open now · {city || state}</span>
                </div>
              )}

              <h1 className="text-[32px] leading-[1.06] tracking-[-0.035em] font-black text-[#14110F] mt-2.5">
                {businessName}
              </h1>

              <p className="text-[14px] text-[#4A4540] leading-[1.55] mt-2 max-w-[350px]">
                {description?.trim() ||
                  `Pick what you love, hold it for ${CONFIG.HOLD_HOURS} hours, and pay by direct bank transfer. No account, no stress.`}
              </p>

              <StorefrontSocialLinks
                instagram={instagram}
                tiktok={tiktok}
                twitter={twitter}
                whatsappNumber={whatsappNumber || phoneNumber}
                className="mt-3"
              />

              {/* 3 Trust Chips */}
              <div className="flex flex-wrap gap-2 mt-4">
                <span className="inline-flex items-center gap-1.5 bg-white border border-[#ECE6DC] rounded-full px-3 py-[7px] text-[11.5px] font-bold text-[#4A4540]">
                  <Clock className="w-3.5 h-3.5 text-[#0B6B4B]" />
                  Stock held {CONFIG.HOLD_HOURS} hrs
                </span>
                <span className="inline-flex items-center gap-1.5 bg-white border border-[#ECE6DC] rounded-full px-3 py-[7px] text-[11.5px] font-bold text-[#4A4540]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0B6B4B]" />
                  Direct transfer
                </span>
                <span className="inline-flex items-center gap-1.5 bg-white border border-[#ECE6DC] rounded-full px-3 py-[7px] text-[11.5px] font-bold text-[#4A4540]">
                  <MessageCircle className="w-3.5 h-3.5 text-[#0B6B4B]" />
                  WhatsApp proof
                </span>
              </div>

              {/* "Have a promo code?" Browsing Bar — visible right as customers start browsing */}
              <div className="mt-3.5">
                {appliedPromo ? (
                  <div className="flex items-center justify-between gap-2 bg-[#E8F8EF] border border-[#A7F3D0] rounded-2xl px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Tag className="w-3.5 h-3.5 text-[#0B6B4B] shrink-0" />
                      <span className="font-mono font-black text-[#0B6B4B]">
                        {appliedPromo.code}
                      </span>
                      <span className="text-[#0B6B4B] font-semibold truncate">
                        · {appliedPromo.pendingBag ? "Saved for your bag" : appliedPromo.label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemovePromo}
                      className="text-[11px] font-extrabold text-[#E4572E] hover:underline cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ) : browsePromoExpanded ? (
                  <div className="bg-white border border-[#ECE6DC] rounded-2xl p-2.5 space-y-1.5 shadow-2xs">
                    <div className="flex items-center gap-2">
                      <Tag className="w-4 h-4 text-[#0B6B4B] ml-1 shrink-0" />
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => {
                          setPromoInput(e.target.value.toUpperCase());
                          if (promoError) setPromoError(null);
                        }}
                        placeholder="Enter promo code (e.g. SAVE10)"
                        className="flex-1 min-w-0 bg-transparent text-xs font-mono font-bold uppercase text-[#14110F] placeholder:font-sans placeholder:normal-case placeholder:font-normal placeholder:text-[#8B847C] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => validatePromoCode(promoInput)}
                        disabled={isValidatingPromo || !promoInput.trim()}
                        className="px-3.5 py-2 rounded-xl bg-[#14110F] text-white text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                      >
                        {isValidatingPromo ? "..." : "Apply"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBrowsePromoExpanded(false);
                          setPromoError(null);
                        }}
                        aria-label="Close promo input"
                        className="p-1.5 text-[#8B847C] hover:text-[#14110F] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {promoError && (
                      <p className="text-[11.5px] text-[#E4572E] font-semibold pl-1">
                        {promoError}
                      </p>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setBrowsePromoExpanded(true)}
                    className="w-full flex items-center justify-between bg-white hover:bg-[#F6F1E8] border border-[#ECE6DC] rounded-2xl px-3.5 py-2.5 text-xs transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 font-bold text-[#14110F]">
                      <Tag className="w-3.5 h-3.5 text-[#0B6B4B]" />
                      Have a promo code?
                    </span>
                    <span className="font-extrabold text-[#0B6B4B]">Enter code →</span>
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Featured Spotlight Card */}
          {!isSearchActive && featuredProduct && (
            <section className="px-[18px] mt-3.5">
              {(() => {
                const featPrice = (Number(featuredProduct.priceKobo) / 100).toLocaleString("en-NG");
                const featImg = featuredProduct.images[0]?.url || "/sample-product.png";
                const featOut = isProductOutOfStock(featuredProduct);
                const featHasVariants =
                  featuredProduct.variants && featuredProduct.variants.length > 0;
                const isFeatAdded = justAddedId === featuredProduct.id;

                return (
                  <div className="rounded-[28px] overflow-hidden relative bg-gradient-to-br from-[#0B3D2E] via-[#0B6B4B] to-[#14A06F] text-white p-[22px] shadow-[0_10px_30px_-12px_rgba(20,17,15,0.22)]">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-10 -top-10 w-48 h-48 rounded-full bg-[radial-gradient(circle,rgba(233,180,76,0.45),transparent_65%)]"
                    />

                    <div className="relative z-10 flex items-center justify-between gap-3.5">
                      <div className="min-w-0 flex-1">
                        <small className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#FFE3A1]">
                          <Sparkles className="w-3 h-3" />
                          Featured pick
                        </small>

                        <button
                          type="button"
                          onClick={() => openProductSheet(featuredProduct)}
                          className="block text-left group cursor-pointer"
                        >
                          <h2 className="text-[22px] font-black leading-[1.1] tracking-[-0.02em] mt-2 line-clamp-2 group-hover:underline">
                            {featuredProduct.name}
                          </h2>
                        </button>

                        {(featuredProduct.description?.trim() ||
                          (featuredProduct.category && featuredProduct.category !== "General"
                            ? featuredProduct.category
                            : dispatchNote?.trim())) && (
                          <p className="text-[12.5px] text-white/85 leading-[1.45] mt-1.5 line-clamp-2">
                            {featuredProduct.description?.trim() ||
                              (featuredProduct.category && featuredProduct.category !== "General"
                                ? featuredProduct.category
                                : dispatchNote?.trim())}
                          </p>
                        )}

                        <div className="mt-3.5">
                          {!featOut && !featHasVariants ? (
                            <button
                              type="button"
                              onClick={() => handleQuickAdd(featuredProduct)}
                              className="inline-flex items-center gap-1.5 bg-[#E9B44C] text-[#14110F] font-extrabold text-[13px] px-[18px] py-[11px] rounded-[14px] hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                            >
                              {isFeatAdded ? (
                                <>
                                  <Check className="w-4 h-4" />
                                  Added to bag
                                </>
                              ) : (
                                <>Add to bag · ₦{featPrice}</>
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openProductSheet(featuredProduct)}
                              className="inline-flex items-center gap-1 bg-[#E9B44C] text-[#14110F] font-extrabold text-[13px] px-[18px] py-[11px] rounded-[14px] hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                            >
                              {featOut ? "View item" : `Choose options · ₦${featPrice}`}
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openProductSheet(featuredProduct)}
                        aria-label={`View ${featuredProduct.name}`}
                        className="w-24 h-24 rounded-2xl bg-white/95 p-1.5 flex items-center justify-center shadow-[0_12px_18px_rgba(0,0,0,0.28)] flex-shrink-0 overflow-hidden cursor-pointer -rotate-3 hover:rotate-0 transition-transform"
                      >
                        <img
                          src={featImg}
                          alt={featuredProduct.name}
                          className="w-full h-full object-contain rounded-xl"
                        />
                      </button>
                    </div>
                  </div>
                );
              })()}
            </section>
          )}

          {/* Search Input */}
          <div className="px-[18px] mt-4">
            <div className="bg-white border border-[#ECE6DC] rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 focus-within:border-[#00A859] transition-colors">
              <Search className="w-4 h-4 text-[#8B847C] flex-shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${businessName}...`}
                className="w-full bg-transparent text-[13.5px] text-[#14110F] placeholder:text-[#8B847C] focus:outline-none"
              />
              {isSearchActive && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="p-1 text-[#8B847C] hover:text-[#14110F] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Pills */}
          {!isSearchActive && categories.length > 1 && (
            <div className="flex gap-2 overflow-x-auto px-[18px] pt-3 pb-1 scrollbar-none">
              {categories.map((cat) => {
                const active = selectedCategory.toLowerCase() === cat.toLowerCase();
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`flex-shrink-0 px-4 py-[9px] rounded-full text-[12.5px] font-bold transition-all cursor-pointer ${
                      active
                        ? "bg-[#14110F] text-white border border-[#14110F]"
                        : "bg-white border border-[#ECE6DC] text-[#4A4540] hover:border-[#14110F]/30"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          {/* Catalog Section Header */}
          <div className="px-[18px] pt-3.5 pb-3">
            {isSearchActive ? (
              <div className="space-y-0.5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-[#14110F]">
                    {filteredProducts.length} result{filteredProducts.length === 1 ? "" : "s"} for “
                    {searchQuery}”
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="text-xs font-bold text-[#0B6B4B] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <p className="text-xs text-[#8B847C]">
                  Searching across all product names and categories.
                </p>
              </div>
            ) : (
              <div className="flex items-baseline justify-between">
                <h3 className="text-[19px] font-black text-[#14110F] tracking-[-0.02em]">
                  {selectedCategory === "All" ? "Shop all" : selectedCategory}
                </h3>
                <span className="text-xs font-semibold text-[#8B847C]">
                  {filteredProducts.length} item{filteredProducts.length === 1 ? "" : "s"}
                </span>
              </div>
            )}
          </div>

          {/* 2-Column Product Grid */}
          <div className="px-[18px]">
            {filteredProducts.length === 0 ? (
              <div className="p-8 text-center rounded-[22px] bg-white border border-dashed border-[#ECE6DC] space-y-2">
                <p className="text-sm font-bold text-[#14110F]">No products found</p>
                <p className="text-xs text-[#8B847C]">
                  Try searching for something else or clear the filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("All");
                  }}
                  className="mt-2 text-xs font-bold text-[#0B6B4B] hover:underline cursor-pointer"
                >
                  Reset all filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-[14px]">
                {filteredProducts.map((p) => {
                  const nairaPrice = (Number(p.priceKobo) / 100).toLocaleString("en-NG");
                  const imageUrl = p.images[0]?.url || "/sample-product.png";
                  const availableStock = p.stockOnHand - p.stockReserved;
                  const isPreorder = Boolean(p.isPreorder);
                  const isOutOfStock = isProductOutOfStock(p);
                  const hasVariants = p.variants && p.variants.length > 0;
                  const lowThreshold = p.lowStockThreshold ?? 4;
                  const isLowStock =
                    !isPreorder &&
                    !isOutOfStock &&
                    !hasVariants &&
                    p.trackStock &&
                    availableStock <= lowThreshold;

                  let badgeText: string | null = null;
                  let badgeClass = "bg-white/92 text-[#14110F]";
                  if (isPreorder) {
                    badgeText = "Pre-order";
                    badgeClass = "bg-indigo-600 text-white";
                  } else if (isOutOfStock) {
                    badgeText = "Sold out";
                    badgeClass = "bg-[#14110F]/85 text-white";
                  } else if (isLowStock) {
                    badgeText = `Only ${availableStock} left`;
                    badgeClass = "bg-[#E4572E] text-white";
                  } else if (hasVariants) {
                    badgeText = `${p.variants.length} options`;
                    badgeClass = "bg-white/92 text-[#14110F]";
                  }

                  const isJustAdded = justAddedId === p.id;

                  return (
                    <div
                      key={p.id}
                      className="bg-white rounded-[22px] border border-[#ECE6DC] overflow-hidden flex flex-col transition-all hover:shadow-[0_10px_28px_-14px_rgba(20,17,15,0.2)]"
                    >
                      {/* Uncropped Product Image Stage */}
                      <button
                        type="button"
                        onClick={() => openProductSheet(p)}
                        className="aspect-[1/1.08] w-full bg-[#F6F1E8] relative p-2.5 flex items-center justify-center overflow-hidden group cursor-pointer"
                      >
                        <img
                          src={imageUrl}
                          alt={p.name}
                          loading="lazy"
                          className={`w-full h-full object-contain rounded-xl transition-transform duration-300 group-hover:scale-105 ${
                            isOutOfStock ? "opacity-55 grayscale-[25%]" : ""
                          }`}
                        />
                        {badgeText && (
                          <span
                            className={`absolute top-2.5 left-2.5 text-[10px] font-extrabold px-2 py-1 rounded-lg tracking-[0.03em] shadow-2xs ${badgeClass}`}
                          >
                            {badgeText}
                          </span>
                        )}
                      </button>

                      {/* Product Info & 1-Tap Quick Add */}
                      <div className="px-[13px] pt-3 pb-3.5 flex-1 flex flex-col justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openProductSheet(p)}
                          className="text-left text-[13.5px] font-bold text-[#14110F] leading-[1.25] min-h-[34px] line-clamp-2 hover:text-[#0B6B4B] transition-colors cursor-pointer"
                        >
                          {p.name}
                        </button>

                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span className="text-[15px] font-black tracking-[-0.01em] text-[#14110F]">
                            ₦{nairaPrice}
                          </span>

                          {isOutOfStock ? null : (
                            <button
                              type="button"
                              onClick={() => handleQuickAdd(p)}
                              aria-label={
                                hasVariants
                                  ? `Choose options for ${p.name}`
                                  : `Add ${p.name} to bag`
                              }
                              className={`w-[34px] h-[34px] rounded-[11px] flex items-center justify-center active:scale-88 transition-all cursor-pointer flex-shrink-0 ${
                                isJustAdded
                                  ? "bg-[#14110F] text-[#E9B44C]"
                                  : "bg-[#0B6B4B] text-white hover:bg-[#09593E]"
                              }`}
                            >
                              {isJustAdded ? (
                                <Check className="w-4 h-4" />
                              ) : (
                                <Plus className="w-[18px] h-[18px] stroke-[2.5]" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Search Fallback Button */}
          {isSearchActive && (
            <div className="px-[18px] mt-6 space-y-3">
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="w-full py-3 px-4 rounded-2xl border border-[#ECE6DC] bg-white hover:bg-[#F6F1E8] text-[#14110F] font-bold text-xs flex items-center justify-center transition-colors cursor-pointer"
              >
                Browse all {products.length} products
              </button>
            </div>
          )}

          {/* Delivery Banner & WhatsApp Support */}
          {!isSearchActive && (
            <div className="px-[18px] mt-8 space-y-3">
              <div className="p-3.5 rounded-2xl bg-white border border-[#ECE6DC] flex items-start gap-3">
                <Truck className="w-4 h-4 text-[#0B6B4B] flex-shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold text-[#14110F]">
                    {city || state} delivery &amp; pickup available
                  </p>
                  <p className="text-[#8B847C]">
                    Exact area fee shown in your bag before you place an order.
                  </p>
                </div>
              </div>

              {cleanWhatsapp && (
                <a
                  href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                    `Hello ${businessName}, I'm browsing your storefront on Ondar and have a question about a product.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-12 rounded-2xl border border-[#ECE6DC] hover:bg-[#F6F1E8] bg-white text-[#14110F] font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                  <span>Chat with {businessName} on WhatsApp</span>
                </a>
              )}
            </div>
          )}

          {/* Verified Buyer Reviews — Inside .app shell */}
          <StorefrontReviewsSection storeSlug={storeSlug} inlineInShell />

          {/* Storefront Footer */}
          <div className="px-[18px]">
            <StorefrontFooter
              businessName={businessName}
              storeSlug={storeSlug}
              whatsappNumber={whatsappNumber}
              phoneNumber={phoneNumber}
              instagram={instagram}
              tiktok={tiktok}
              twitter={twitter}
              city={city}
              state={state}
              returnPolicy={returnPolicy || undefined}
            />
          </div>
        </main>

        {/* Floating Dark Sticky Bottom Bag Bar (.barwrap / .bar) */}
        <div
          className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[440px] px-4 pb-3 z-30 pointer-events-none transition-transform duration-350 ease-out ${
            hasBagBar ? "translate-y-0" : "translate-y-[140%]"
          }`}
        >
          <div className="pointer-events-auto bg-[#14110F] text-white rounded-[20px] px-[18px] py-3.5 flex items-center justify-between shadow-[0_18px_40px_-10px_rgba(0,0,0,0.5)]">
            <div>
              <small className="block text-[11px] text-white/65">
                {totalCount} item{totalCount === 1 ? "" : "s"}
              </small>
              <b className="text-[16px] font-black tracking-tight">₦{subtotalNaira}</b>
            </div>
            <button
              type="button"
              onClick={() => setActiveSheet("bag")}
              className="bg-[#E9B44C] text-[#14110F] font-extrabold px-4 py-2.5 rounded-[13px] text-[13px] hover:brightness-105 active:scale-95 transition-all cursor-pointer"
            >
              View bag →
            </button>
          </div>
        </div>

        {/* ================================================================= */}
        {/* BOTTOM-SHEET SCRIM */}
        {/* ================================================================= */}
        <div
          onClick={() => setActiveSheet(null)}
          aria-hidden={activeSheet === null}
          className={`fixed inset-0 bg-[#14110F]/50 backdrop-blur-[3px] z-40 transition-opacity duration-250 ${
            activeSheet !== null
              ? "opacity-100 pointer-events-auto"
              : "opacity-0 pointer-events-none"
          }`}
        />

        {/* ================================================================= */}
        {/* SHEET 0: PRODUCT DETAIL BOTTOM-SHEET */}
        {/* ================================================================= */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedProduct?.name || "Product details"}
          className={`fixed left-1/2 bottom-0 w-full max-w-[440px] bg-[#FBF8F3] rounded-t-[30px] z-50 max-h-[92vh] overflow-y-auto px-5 pt-2.5 pb-6 shadow-[0_-18px_50px_rgba(20,17,15,0.28)] transition-transform duration-350 ease-out ${
            activeSheet === "product" && selectedProduct
              ? "-translate-x-1/2 translate-y-0"
              : "-translate-x-1/2 translate-y-[105%] pointer-events-none"
          }`}
        >
          <div className="w-11 h-[5px] rounded-full bg-[#D9D2C6] mx-auto mb-3.5" />
          {selectedProduct &&
            (() => {
              const pImages =
                selectedProduct.images.length > 0
                  ? selectedProduct.images.map((i) => i.url)
                  : ["/sample-product.png"];
              const activeImg = pImages[productImageIdx] || pImages[0];
              const hasVars = selectedProduct.variants && selectedProduct.variants.length > 0;
              const chosenVar = hasVars
                ? selectedProduct.variants.find((v) => v.id === selectedVariantId) ||
                  selectedProduct.variants[0]
                : null;
              const unitKobo = chosenVar?.priceKobo
                ? Number(chosenVar.priceKobo)
                : Number(selectedProduct.priceKobo);
              const varStock = chosenVar
                ? Math.max(0, chosenVar.stockOnHand - chosenVar.stockReserved)
                : selectedProduct.trackStock
                ? Math.max(0, selectedProduct.stockOnHand - selectedProduct.stockReserved)
                : 999;
              const isPre = Boolean(selectedProduct.isPreorder);
              const isOut =
                !isPre &&
                (selectedProduct.isOutOfStockManual ||
                  (chosenVar ? varStock <= 0 : selectedProduct.trackStock && varStock <= 0));
              const fullProductUrl = previewTemplate
                ? `/s/${storeSlug}/p/${selectedProduct.slug}?previewTemplate=${previewTemplate}`
                : `/s/${storeSlug}/p/${selectedProduct.slug}`;

              return (
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0B6B4B]">
                      {selectedProduct.category || businessName}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShareProduct(selectedProduct)}
                        aria-label="Share product"
                        className="h-8 px-2.5 rounded-full bg-white border border-[#ECE6DC] text-[#14110F] text-[11.5px] font-bold inline-flex items-center gap-1.5 hover:bg-[#F6F1E8] cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5 text-[#0B6B4B]" />
                        Share
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSheet(null)}
                        aria-label="Close"
                        className="w-8 h-8 rounded-full bg-white border border-[#ECE6DC] text-[#4A4540] flex items-center justify-center hover:text-[#14110F] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Uncropped Main Image */}
                  <div className="aspect-square w-full max-h-[280px] rounded-[22px] bg-[#F6F1E8] border border-[#ECE6DC] p-3 flex items-center justify-center overflow-hidden">
                    <img
                      src={activeImg}
                      alt={selectedProduct.name}
                      className="w-full h-full object-contain rounded-xl"
                    />
                  </div>

                  {pImages.length > 1 && (
                    <div className="flex gap-2 mt-2.5 overflow-x-auto pb-1">
                      {pImages.map((url, idx) => (
                        <button
                          key={url + idx}
                          type="button"
                          onClick={() => setProductImageIdx(idx)}
                          className={`w-14 h-14 rounded-xl bg-[#F6F1E8] p-1 border-2 flex-shrink-0 overflow-hidden cursor-pointer ${
                            idx === productImageIdx
                              ? "border-[#0B6B4B]"
                              : "border-[#ECE6DC] opacity-70"
                          }`}
                        >
                          <img
                            src={url}
                            alt=""
                            className="w-full h-full object-contain rounded-lg"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mt-3.5 flex items-start justify-between gap-3">
                    <h4 className="text-[20px] font-black tracking-tight text-[#14110F] leading-tight">
                      {selectedProduct.name}
                    </h4>
                    <span className="text-[19px] font-black text-[#0B6B4B] shrink-0">
                      ₦{formatKoboToNaira(unitKobo)}
                    </span>
                  </div>

                  {selectedProduct.description && (
                    <p className="text-[13px] text-[#4A4540] leading-relaxed mt-2">
                      {selectedProduct.description}
                    </p>
                  )}

                  {/* Variant Picker */}
                  {hasVars && (
                    <div className="mt-4">
                      <label className="block text-[11.5px] font-extrabold text-[#14110F] mb-2">
                        Choose option
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {selectedProduct.variants.map((v) => {
                          const vAvail = Math.max(0, v.stockOnHand - v.stockReserved);
                          const vSelected = chosenVar?.id === v.id;
                          const vPrice = v.priceKobo
                            ? Number(v.priceKobo)
                            : Number(selectedProduct.priceKobo);
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => setSelectedVariantId(v.id)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                vSelected
                                  ? "bg-[#14110F] text-white border-[#14110F]"
                                  : "bg-white text-[#14110F] border-[#ECE6DC] hover:border-[#14110F]/40"
                              } ${!isPre && vAvail <= 0 ? "opacity-50" : ""}`}
                            >
                              {v.title}
                              {v.priceKobo ? ` · ₦${formatKoboToNaira(vPrice)}` : ""}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Quantity + Stock row */}
                  {!isOut && (
                    <div className="mt-4 flex items-center justify-between">
                      <div>
                        <span className="text-xs font-extrabold text-[#14110F] block">
                          Quantity
                        </span>
                        <span className="text-[11px] text-[#8B847C]">
                          {isPre
                            ? selectedProduct.preorderNote || "Made to order / Pre-order"
                            : selectedProduct.trackStock || chosenVar
                            ? `${varStock} available`
                            : "In stock"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-[#F3EEE5] rounded-xl p-1">
                        <button
                          type="button"
                          onClick={() => setProductQty((q) => Math.max(1, q - 1))}
                          className="w-8 h-8 rounded-[9px] bg-white font-extrabold flex items-center justify-center shadow-2xs cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="min-w-[26px] text-center text-sm font-black">
                          {productQty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setProductQty((q) =>
                              isPre ? q + 1 : Math.min(Math.max(1, varStock), q + 1)
                            )
                          }
                          className="w-8 h-8 rounded-[9px] bg-white font-extrabold flex items-center justify-center shadow-2xs cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isOut}
                    onClick={handleAddFromProductSheet}
                    className="w-full mt-5 bg-[#0B6B4B] hover:bg-[#09593E] disabled:bg-neutral-300 text-white font-extrabold text-[15px] py-4 rounded-[17px] shadow-[0_12px_24px_-10px_rgba(11,107,75,0.7)] active:scale-[0.98] transition-all cursor-pointer"
                  >
                    {isOut
                      ? "Out of stock"
                      : `Add to bag · ₦${formatKoboToNaira(unitKobo * productQty)}`}
                  </button>

                  <div className="mt-3 text-center">
                    <Link
                      href={fullProductUrl}
                      onClick={() => setActiveSheet(null)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#8B847C] hover:text-[#14110F]"
                    >
                      <span>Open full product page</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })()}
        </div>

        {/* ================================================================= */}
        {/* SHEET 1: YOUR BAG (bagSheet) */}
        {/* ================================================================= */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Your bag"
          className={`fixed left-1/2 bottom-0 w-full max-w-[440px] bg-[#FBF8F3] rounded-t-[30px] z-50 max-h-[92vh] overflow-y-auto px-5 pt-2.5 pb-6 shadow-[0_-18px_50px_rgba(20,17,15,0.28)] transition-transform duration-350 ease-out ${
            activeSheet === "bag"
              ? "-translate-x-1/2 translate-y-0"
              : "-translate-x-1/2 translate-y-[105%] pointer-events-none"
          }`}
        >
          <div className="w-11 h-[5px] rounded-full bg-[#D9D2C6] mx-auto mb-3.5" />

          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h4 className="text-[21px] font-black tracking-[-0.02em] text-[#14110F]">
                Your bag
              </h4>
              <p className="text-[12.5px] text-[#8B847C]">
                Review, change quantity, or remove anything.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              aria-label="Close bag"
              className="w-8 h-8 rounded-full bg-white border border-[#ECE6DC] text-[#4A4540] flex items-center justify-center hover:text-[#14110F] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {items.length === 0 ? (
            <div className="text-center py-9 px-3 text-[#8B847C]">
              <div className="w-14 h-14 rounded-2xl bg-white border border-[#ECE6DC] flex items-center justify-center mx-auto mb-3 text-[#0B6B4B]">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-[#14110F]">Your bag is empty</p>
              <p className="text-xs mt-1">Tap + on any item to add it here.</p>
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                {items.map((item) => {
                  const lineTotal = formatKoboToNaira(item.priceKobo * item.quantity);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 bg-white border border-[#ECE6DC] rounded-[18px] p-2.5"
                    >
                      <div className="w-14 h-14 rounded-[14px] bg-[#F6F1E8] p-1 flex items-center justify-center flex-shrink-0 overflow-hidden">
                        <img
                          src={item.imageUrl || "/sample-product.png"}
                          alt={item.productName}
                          className="w-full h-full object-contain rounded-lg"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <b className="block text-[13.5px] font-bold text-[#14110F] truncate">
                          {item.productName}
                        </b>
                        {item.variantTitle && (
                          <span className="block text-[11px] text-[#8B847C] truncate">
                            {item.variantTitle}
                          </span>
                        )}
                        <span className="text-[13px] font-extrabold text-[#0B6B4B]">
                          ₦{lineTotal}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 bg-[#F3EEE5] rounded-xl p-[3px] flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, -1)}
                          aria-label={`Decrease quantity of ${item.productName}`}
                          className="w-7 h-7 rounded-[9px] bg-white text-[#14110F] font-extrabold flex items-center justify-center shadow-2xs cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="min-w-[20px] text-center text-[13px] font-extrabold text-[#14110F]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, 1)}
                          aria-label={`Increase quantity of ${item.productName}`}
                          className="w-7 h-7 rounded-[9px] bg-white text-[#14110F] font-extrabold flex items-center justify-center shadow-2xs cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.productName}`}
                        className="w-8 h-8 rounded-[10px] text-[#E4572E] bg-[#FDECE7] flex items-center justify-center flex-shrink-0 cursor-pointer hover:brightness-95"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Promo Code Box inside Bag */}
              {renderSheetPromoBox()}

              <div className="bg-white border border-[#ECE6DC] rounded-[18px] px-4 py-3.5 my-3.5 space-y-1.5 text-[13px] text-[#4A4540]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-bold text-[#14110F]">₦{subtotalNaira}</span>
                </div>
                {discountKobo > 0 && (
                  <div className="flex justify-between text-[#0B6B4B] font-bold">
                    <span>Promo ({appliedPromo?.code})</span>
                    <span>−₦{formatKoboToNaira(discountKobo)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>{deliveryType === "pickup" ? "Pickup" : "Delivery"}</span>
                  <span>
                    {deliveryType === "pickup" || effectiveDeliveryFeeKobo === 0
                      ? "Free"
                      : `₦${formatKoboToNaira(effectiveDeliveryFeeKobo)}`}
                  </span>
                </div>
                <div className="flex justify-between border-t border-dashed border-[#ECE6DC] pt-2.5 mt-1.5 text-[16px] font-black text-[#14110F]">
                  <span>Total</span>
                  <span>₦{formatKoboToNaira(orderTotalKobo)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setActiveSheet("details");
                }}
                className="w-full bg-[#0B6B4B] hover:bg-[#09593E] text-white font-extrabold text-[15px] py-4 rounded-[17px] shadow-[0_12px_24px_-10px_rgba(11,107,75,0.7)] active:scale-[0.98] transition-all cursor-pointer"
              >
                Continue to delivery
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setActiveSheet(null)}
            className="w-full mt-2.5 py-3 font-bold text-[13px] text-[#4A4540] hover:text-[#14110F] cursor-pointer"
          >
            Keep shopping
          </button>
        </div>

        {/* ================================================================= */}
        {/* SHEET 2: DELIVERY & CONTACT DETAILS (detailsSheet) */}
        {/* ================================================================= */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delivery details"
          className={`fixed left-1/2 bottom-0 w-full max-w-[440px] bg-[#FBF8F3] rounded-t-[30px] z-50 max-h-[92vh] overflow-y-auto px-5 pt-2.5 pb-6 shadow-[0_-18px_50px_rgba(20,17,15,0.28)] transition-transform duration-350 ease-out ${
            activeSheet === "details"
              ? "-translate-x-1/2 translate-y-0"
              : "-translate-x-1/2 translate-y-[105%] pointer-events-none"
          }`}
        >
          <div className="w-11 h-[5px] rounded-full bg-[#D9D2C6] mx-auto mb-3" />

          <div className="flex items-center justify-between mb-2">
            <span className="inline-block px-3 py-1 rounded-full bg-[#EFE9DE] text-[#14110F] text-[11px] font-extrabold">
              Step 1 of 2 · Delivery details
            </span>
            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              aria-label="Close"
              className="w-8 h-8 rounded-full bg-white border border-[#ECE6DC] text-[#4A4540] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h4 className="text-[21px] font-black tracking-[-0.02em] text-[#14110F]">
            Delivery details
          </h4>
          <p className="text-[12.5px] text-[#8B847C] mb-3">
            Enter your contact details and choose how you want your order fulfilled.
          </p>

          {formError && (
            <div className="p-3 mb-3 rounded-2xl bg-[#FDECE7] border border-[#E4572E]/30 text-[#E4572E] text-xs font-bold">
              {formError}
            </div>
          )}

          <div className="space-y-3">
            {/* Full Name */}
            <div>
              <label className="block text-[11.5px] font-extrabold text-[#14110F] mb-1.5">
                Full name *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Tolu Adeyemi"
                className="w-full bg-white border-[1.5px] border-[#ECE6DC] rounded-[14px] px-3.5 py-3 text-[14.5px] text-[#14110F] placeholder:text-[#8B847C] focus:outline-none focus:border-[#00A859] focus:ring-4 focus:ring-[#00A859]/10"
              />
            </div>

            {/* Phone Number (+234 formatted) */}
            <div>
              <label className="block text-[11.5px] font-extrabold text-[#14110F] mb-1.5">
                Phone number *
              </label>
              <div className="flex items-stretch bg-white border-[1.5px] border-[#ECE6DC] rounded-[14px] overflow-hidden focus-within:border-[#00A859] focus-within:ring-4 focus-within:ring-[#00A859]/10">
                <span className="px-3 bg-[#F6F1E8] border-r border-[#ECE6DC] font-extrabold text-[13px] text-[#4A4540] flex items-center select-none">
                  🇳🇬 +234
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => {
                    let v = e.target.value.replace(/[^\d+\s]/g, "");
                    const compact = v.replace(/\s+/g, "");
                    if (compact.startsWith("+2340")) v = compact.slice(5);
                    else if (compact.startsWith("+234")) v = compact.slice(4);
                    else if (compact.startsWith("2340") && compact.length >= 14)
                      v = compact.slice(4);
                    else if (compact.startsWith("234") && compact.length >= 13)
                      v = compact.slice(3);
                    const digits = v.replace(/\D/g, "").replace(/^0+/, "").slice(0, 10);
                    const formatted = [
                      digits.slice(0, 3),
                      digits.slice(3, 6),
                      digits.slice(6, 10),
                    ]
                      .filter(Boolean)
                      .join(" ");
                    setPhone(formatted);
                    if (formError) setFormError(null);
                  }}
                  onBlur={() => {
                    if (phone.trim()) setPhone(formatNigerianInputSubscriber(phone));
                  }}
                  placeholder="803 123 4567"
                  className="flex-1 px-3.5 py-3 text-[14.5px] text-[#14110F] placeholder:text-[#8B847C] bg-transparent focus:outline-none"
                />
              </div>
              <p className="text-[11.5px] text-[#8B847C] mt-1.5">
                Saved as <b className="text-[#0B6B4B]">{formattedPhonePreview}</b>
              </p>
            </div>

            {/* Email Address (kept visible for digital receipts) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11.5px] font-extrabold text-[#14110F]">
                  Email address
                </label>
                <span className="text-[11px] text-[#00A859] font-semibold">Required · for tracking link &amp; receipt</span>
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tolu@example.com"
                className="w-full bg-white border-[1.5px] border-[#ECE6DC] rounded-[14px] px-3.5 py-3 text-[14.5px] text-[#14110F] placeholder:text-[#8B847C] focus:outline-none focus:border-[#00A859] focus:ring-4 focus:ring-[#00A859]/10"
              />
            </div>

            {/* Fulfilment Mode Segmented Control */}
            {isDeliveryAvailable && isPickupAvailable && (
              <div>
                <label className="block text-[11.5px] font-extrabold text-[#14110F] mb-1.5">
                  How do you want it?
                </label>
                <div className="grid grid-cols-2 bg-[#EFE9DE] rounded-[14px] p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setDeliveryType("delivery")}
                    className={`py-2.5 rounded-[11px] font-extrabold text-[13px] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      deliveryType === "delivery"
                        ? "bg-white text-[#14110F] shadow-xs"
                        : "text-[#4A4540]"
                    }`}
                  >
                    <Truck className="w-4 h-4" />
                    Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryType("pickup")}
                    className={`py-2.5 rounded-[11px] font-extrabold text-[13px] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      deliveryType === "pickup"
                        ? "bg-white text-[#14110F] shadow-xs"
                        : "text-[#4A4540]"
                    }`}
                  >
                    <Store className="w-4 h-4" />
                    Pickup
                  </button>
                </div>
              </div>
            )}

            {deliveryType === "delivery" ? (
              <>
                {availableStates.length > 1 && (
                  <div>
                    <label className="block text-[11.5px] font-extrabold text-[#14110F] mb-1.5">
                      State
                    </label>
                    <select
                      value={selectedState}
                      onChange={(e) => setSelectedState(e.target.value)}
                      className="w-full bg-white border-[1.5px] border-[#ECE6DC] rounded-[14px] px-3.5 py-3 text-[14px] font-semibold text-[#14110F] focus:outline-none focus:border-[#00A859]"
                    >
                      {availableStates.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[11.5px] font-extrabold text-[#14110F] mb-1.5">
                    Delivery area
                  </label>
                  <select
                    value={selectedArea}
                    onChange={(e) => setSelectedArea(e.target.value)}
                    className="w-full bg-white border-[1.5px] border-[#ECE6DC] rounded-[14px] px-3.5 py-3 text-[14px] font-semibold text-[#14110F] focus:outline-none focus:border-[#00A859]"
                  >
                    {areaChoices.map((area) => (
                      <option key={area.name} value={area.name}>
                        {area.name} —{" "}
                        {area.isFree || area.feeKobo === 0
                          ? "Free"
                          : `₦${formatKoboToNaira(area.feeKobo)}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11.5px] font-extrabold text-[#14110F] mb-1.5">
                    Street address *
                  </label>
                  <input
                    type="text"
                    value={streetAddress}
                    onChange={(e) => {
                      setStreetAddress(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="12 Allen Avenue, Ikeja"
                    className="w-full bg-white border-[1.5px] border-[#ECE6DC] rounded-[14px] px-3.5 py-3 text-[14.5px] text-[#14110F] placeholder:text-[#8B847C] focus:outline-none focus:border-[#00A859] focus:ring-4 focus:ring-[#00A859]/10"
                  />
                </div>
              </>
            ) : (
              <div className="p-3.5 rounded-2xl bg-white border border-[#ECE6DC] flex items-start gap-2.5 text-xs">
                <MapPin className="w-4 h-4 text-[#0B6B4B] shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold text-[#14110F]">Pickup location · Free</p>
                  <p className="text-[#4A4540] mt-0.5">
                    {pickupAddress || `${city}, ${state}`}
                  </p>
                </div>
              </div>
            )}

            {/* Optional Order Note */}
            <div>
              <label className="block text-[11.5px] font-extrabold text-[#14110F] mb-1.5">
                Note to seller <span className="font-normal text-[#8B847C]">(optional)</span>
              </label>
              <input
                type="text"
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="Gate code, landmark, or gift note"
                className="w-full bg-white border-[1.5px] border-[#ECE6DC] rounded-[14px] px-3.5 py-2.5 text-[13.5px] text-[#14110F] placeholder:text-[#8B847C] focus:outline-none focus:border-[#00A859]"
              />
            </div>
          </div>

          {/* Promo Code Box */}
          {renderSheetPromoBox()}

          {/* Totals Box */}
          <div className="bg-white border border-[#ECE6DC] rounded-[18px] px-4 py-3.5 my-3.5 space-y-1.5 text-[13px] text-[#4A4540]">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-bold text-[#14110F]">₦{subtotalNaira}</span>
            </div>
            {discountKobo > 0 && (
              <div className="flex justify-between text-[#0B6B4B] font-bold">
                <span>Promo ({appliedPromo?.code})</span>
                <span>−₦{formatKoboToNaira(discountKobo)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>{deliveryType === "pickup" ? "Pickup" : "Delivery"}</span>
              <span className="font-bold text-[#14110F]">
                {deliveryType === "pickup" || effectiveDeliveryFeeKobo === 0
                  ? "Free"
                  : `₦${formatKoboToNaira(effectiveDeliveryFeeKobo)}`}
              </span>
            </div>
            <div className="flex justify-between border-t border-dashed border-[#ECE6DC] pt-2.5 mt-1.5 text-[16px] font-black text-[#14110F]">
              <span>Total</span>
              <span>₦{formatKoboToNaira(orderTotalKobo)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleContinueToReview}
            className="w-full bg-[#0B6B4B] hover:bg-[#09593E] text-white font-extrabold text-[15px] py-4 rounded-[17px] shadow-[0_12px_24px_-10px_rgba(11,107,75,0.7)] active:scale-[0.98] transition-all cursor-pointer"
          >
            Review order →
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet("bag")}
            className="w-full mt-2.5 py-3 font-bold text-[13px] text-[#4A4540] hover:text-[#14110F] cursor-pointer"
          >
            ← Back to bag
          </button>
        </div>

        {/* ================================================================= */}
        {/* SHEET 3: REVIEW ORDER ("One last look") */}
        {/* ================================================================= */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Review order"
          className={`fixed left-1/2 bottom-0 w-full max-w-[440px] bg-[#FBF8F3] rounded-t-[30px] z-50 max-h-[92vh] overflow-y-auto px-5 pt-2.5 pb-6 shadow-[0_-18px_50px_rgba(20,17,15,0.28)] transition-transform duration-350 ease-out ${
            activeSheet === "review"
              ? "-translate-x-1/2 translate-y-0"
              : "-translate-x-1/2 translate-y-[105%] pointer-events-none"
          }`}
        >
          <div className="w-11 h-[5px] rounded-full bg-[#D9D2C6] mx-auto mb-3" />

          <div className="flex items-center justify-between mb-2">
            <span className="inline-block px-3 py-1 rounded-full bg-[#EFE9DE] text-[#14110F] text-[11px] font-extrabold">
              Step 2 of 2 · Review order
            </span>
            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              aria-label="Close"
              className="w-8 h-8 rounded-full bg-white border border-[#ECE6DC] text-[#4A4540] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h4 className="text-[21px] font-black tracking-[-0.02em] text-[#14110F]">
            One last look
          </h4>
          <p className="text-[12.5px] text-[#8B847C] mb-4">
            Confirm your items and details before reserving stock for {CONFIG.HOLD_HOURS} hours.
          </p>

          {formError && (
            <div className="p-3 mb-3 rounded-2xl bg-[#FDECE7] border border-[#E4572E]/30 text-[#E4572E] text-xs font-bold">
              {formError}
            </div>
          )}

          {/* Items Summary */}
          <div className="bg-white border border-[#ECE6DC] rounded-[18px] p-3.5 space-y-2.5 mb-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#14110F]">
                Items ({totalCount})
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet("bag")}
                className="text-xs font-bold text-[#0B6B4B] hover:underline cursor-pointer"
              >
                Edit bag
              </button>
            </div>
            <div className="divide-y divide-[#ECE6DC]">
              {items.map((it) => (
                <div key={it.id} className="py-2 first:pt-0 last:pb-0 flex items-center gap-2.5">
                  <div className="w-11 h-11 rounded-xl bg-[#F6F1E8] p-1 flex items-center justify-center shrink-0">
                    <img
                      src={it.imageUrl || "/sample-product.png"}
                      alt={it.productName}
                      className="w-full h-full object-contain rounded-lg"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#14110F] truncate">
                      {it.productName}
                    </p>
                    <p className="text-[11px] text-[#8B847C]">
                      Qty {it.quantity}
                      {it.variantTitle ? ` · ${it.variantTitle}` : ""}
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-[#14110F] shrink-0">
                    ₦{formatKoboToNaira(it.priceKobo * it.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Contact & Delivery Summary */}
          <div className="bg-white border border-[#ECE6DC] rounded-[18px] p-3.5 space-y-1.5 text-xs mb-3">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[#14110F]">Contact &amp; fulfilment</span>
              <button
                type="button"
                onClick={() => setActiveSheet("details")}
                className="font-bold text-[#0B6B4B] hover:underline cursor-pointer"
              >
                Edit
              </button>
            </div>
            <p className="font-bold text-[#14110F]">{fullName}</p>
            <p className="text-[#4A4540]">
              {formattedPhonePreview}
              {email.trim() ? ` · ${email.trim()}` : ""}
            </p>
            <p className="text-[#4A4540] pt-1 border-t border-[#ECE6DC]">
              {deliveryType === "delivery"
                ? `Delivery: ${streetAddress}, ${selectedArea}, ${selectedState}`
                : `Pickup: ${pickupAddress || `${city}, ${state}`}`}
            </p>
            {orderNote.trim() && (
              <p className="text-[#8B847C] italic">Note: “{orderNote.trim()}”</p>
            )}
          </div>

          {/* Final Totals */}
          <div className="bg-white border border-[#ECE6DC] rounded-[18px] px-4 py-3.5 mb-4 space-y-1.5 text-[13px] text-[#4A4540]">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-bold text-[#14110F]">₦{subtotalNaira}</span>
            </div>
            {discountKobo > 0 && (
              <div className="flex justify-between text-[#0B6B4B] font-bold">
                <span>Promo ({appliedPromo?.code})</span>
                <span>−₦{formatKoboToNaira(discountKobo)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>{deliveryType === "pickup" ? "Pickup" : "Delivery"}</span>
              <span className="font-bold text-[#14110F]">
                {deliveryType === "pickup" || effectiveDeliveryFeeKobo === 0
                  ? "Free"
                  : `₦${formatKoboToNaira(effectiveDeliveryFeeKobo)}`}
              </span>
            </div>
            <div className="flex justify-between border-t border-dashed border-[#ECE6DC] pt-2.5 mt-1.5 text-[16px] font-black text-[#14110F]">
              <span>You&apos;ll pay exactly</span>
              <span className="text-[#0B6B4B]">₦{formatKoboToNaira(orderTotalKobo)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={isPlacingOrder}
            onClick={handlePlaceOrder}
            className="w-full bg-[#0B6B4B] hover:bg-[#09593E] disabled:opacity-60 text-white font-extrabold text-[15px] py-4 rounded-[17px] shadow-[0_12px_24px_-10px_rgba(11,107,75,0.7)] active:scale-[0.98] transition-all cursor-pointer"
          >
            {isPlacingOrder
              ? "Reserving your items..."
              : `Place order · ₦${formatKoboToNaira(orderTotalKobo)}`}
          </button>

          <button
            type="button"
            disabled={isPlacingOrder}
            onClick={() => setActiveSheet("details")}
            className="w-full mt-2.5 py-3 font-bold text-[13px] text-[#4A4540] hover:text-[#14110F] cursor-pointer"
          >
            ← Back to delivery details
          </button>
        </div>

        {/* ================================================================= */}
        {/* SHEET 4: PAY & 6-HOUR STOCK HOLD (paySheet) */}
        {/* ================================================================= */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Complete bank transfer"
          className={`fixed left-1/2 bottom-0 w-full max-w-[440px] bg-[#FBF8F3] rounded-t-[30px] z-50 max-h-[92vh] overflow-y-auto px-5 pt-2.5 pb-6 shadow-[0_-18px_50px_rgba(20,17,15,0.28)] transition-transform duration-350 ease-out ${
            activeSheet === "pay" && placedOrder
              ? "-translate-x-1/2 translate-y-0"
              : "-translate-x-1/2 translate-y-[105%] pointer-events-none"
          }`}
        >
          <div className="w-11 h-[5px] rounded-full bg-[#D9D2C6] mx-auto mb-3.5" />

          {placedOrder && (
            <div>
              {/* 6-Hour Stock Hold Banner (.hold) */}
              <div className="flex items-center gap-3 bg-[#FFF5DC] border border-[#F3DFA2] rounded-2xl px-3.5 py-3 mb-3.5">
                <span className="text-2xl select-none" aria-hidden="true">
                  ⏳
                </span>
                <div>
                  <b className="block text-[13px] font-extrabold text-[#14110F]">
                    Your items are reserved (Order #OND-{placedOrder.orderNumber})
                  </b>
                  <span className="text-xs text-[#7A5B12] font-medium">
                    Held for {formatHoldTimer(holdSecondsLeft)} — transfer before it ends.
                  </span>
                </div>
              </div>

              {/* Amount Display (.amount) */}
              <div className="text-center my-2.5">
                <small className="text-[11.5px] text-[#8B847C] font-bold">
                  Transfer exactly
                </small>
                <b className="block text-[34px] font-black tracking-[-0.03em] text-[#14110F] leading-tight">
                  ₦{formatKoboToNaira(placedOrder.totalKobo)}
                </b>
              </div>

              {/* Dark Gradient Bank Card (.bank) */}
              {placedOrder.bankDetails ? (
                <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#14110F] to-[#2B2622] text-white p-[18px] mb-3">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-8 -bottom-8 w-32 h-32 rounded-full bg-[#E9B44C]/20"
                  />
                  <small className="block text-[10.5px] tracking-[0.12em] uppercase text-white/60 font-bold">
                    {businessName} · {placedOrder.bankDetails.bankName}
                  </small>
                  <div className="flex items-center justify-between gap-2 mt-1.5 mb-1">
                    <span className="text-[26px] font-black tracking-[0.04em] font-mono select-all">
                      {placedOrder.bankDetails.accountNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          placedOrder.bankDetails!.accountNumber,
                          "acct",
                          "Account number copied ✅"
                        )
                      }
                      className="text-[11.5px] bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-[10px] font-bold inline-flex items-center gap-1 cursor-pointer relative z-10"
                    >
                      {copiedKey === "acct" ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#E9B44C]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[13px] text-white/85 font-semibold">
                    {placedOrder.bankDetails.accountName}
                  </p>
                  <div className="mt-2.5 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11.5px] text-white/70">
                    <span>Reference: OND-{placedOrder.orderNumber}</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          `OND-${placedOrder.orderNumber}`,
                          "ref",
                          "Reference copied ✅"
                        )
                      }
                      className="text-[#FFE3A1] font-bold hover:underline cursor-pointer"
                    >
                      {copiedKey === "ref" ? "Copied" : "Copy ref"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-white border border-[#ECE6DC] text-xs text-[#4A4540] text-center mb-3">
                  Message {businessName} on WhatsApp for bank transfer account details.
                </div>
              )}

              {/* Optional Sender Name */}
              <div className="mb-2.5">
                <label className="block text-[11.5px] font-extrabold text-[#14110F] mb-1">
                  Name on your bank account{" "}
                  <span className="font-normal text-[#8B847C]">(optional)</span>
                </label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Helps seller confirm your alert faster"
                  className="w-full bg-white border border-[#ECE6DC] rounded-[13px] px-3.5 py-2.5 text-xs text-[#14110F] placeholder:text-[#8B847C] focus:outline-none focus:border-[#00A859]"
                />
              </div>

              {formError && (
                <div className="p-2.5 mb-2.5 rounded-xl bg-[#FDECE7] text-[#E4572E] text-xs font-bold text-center">
                  {formError}
                </div>
              )}

              <p className="text-[11px] text-[#8B847C] text-center mb-3">
                Ondar does not hold your payment — pay only to the account shown above.
              </p>

              <button
                type="button"
                disabled={isClaimingPayment}
                onClick={handleSentPayment}
                className="w-full bg-[#25D366] hover:bg-[#20ba59] disabled:opacity-60 text-white font-extrabold text-[15px] py-4 rounded-[17px] shadow-[0_12px_24px_-10px_rgba(37,211,102,0.7)] active:scale-[0.98] transition-all cursor-pointer"
              >
                {isClaimingPayment ? "Sending payment claim..." : "✅ I've sent the payment"}
              </button>

              {placedOrder.publicToken && (
                <Link
                  href={`/s/${storeSlug}/order/${placedOrder.publicToken}`}
                  onClick={() => setActiveSheet(null)}
                  className="w-full mt-2.5 py-2.5 font-bold text-[12.5px] text-[#0B6B4B] hover:underline flex items-center justify-center gap-1"
                >
                  <span>Pay later · View order tracking link</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              )}

              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-full py-2 font-bold text-[12.5px] text-[#4A4540] hover:text-[#14110F] cursor-pointer"
              >
                Close (stock stays held)
              </button>
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* SHEET 5: PAYMENT CLAIM SENT (doneSheet) */}
        {/* ================================================================= */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Payment claim sent"
          className={`fixed left-1/2 bottom-0 w-full max-w-[440px] bg-[#FBF8F3] rounded-t-[30px] z-50 max-h-[92vh] overflow-y-auto px-5 pt-2.5 pb-6 shadow-[0_-18px_50px_rgba(20,17,15,0.28)] transition-transform duration-350 ease-out ${
            activeSheet === "done" && placedOrder
              ? "-translate-x-1/2 translate-y-0"
              : "-translate-x-1/2 translate-y-[105%] pointer-events-none"
          }`}
        >
          <div className="w-11 h-[5px] rounded-full bg-[#D9D2C6] mx-auto mb-3.5" />

          {placedOrder && (
            <div className="text-center pt-2">
              <div className="w-[78px] h-[78px] rounded-full bg-[#DDF5E8] flex items-center justify-center text-[38px] mx-auto mb-3.5">
                🎉
              </div>
              <h4 className="text-[21px] font-black tracking-[-0.02em] text-[#14110F] mb-1">
                Payment claim sent!
              </h4>
              <p className="text-[12.5px] text-[#8B847C] leading-relaxed mb-5 px-2">
                Order #OND-{placedOrder.orderNumber} · {businessName} will confirm once they see
                the alert. Send your receipt on WhatsApp so they can confirm faster.
              </p>

              {cleanWhatsapp && (
                <button
                  type="button"
                  onClick={() => openWhatsappReceipt(placedOrder)}
                  className="w-full bg-[#25D366] hover:bg-[#20ba59] text-white font-extrabold text-[15px] py-4 rounded-[17px] shadow-[0_12px_24px_-10px_rgba(37,211,102,0.7)] flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <WhatsAppIcon className="w-5 h-5 text-white" />
                  <span>Send receipt on WhatsApp</span>
                </button>
              )}

              {placedOrder.publicToken && (
                <Link
                  href={`/s/${storeSlug}/order/${placedOrder.publicToken}`}
                  onClick={() => setActiveSheet(null)}
                  className="w-full mt-3 py-3 rounded-2xl bg-white border border-[#ECE6DC] font-extrabold text-xs text-[#14110F] hover:bg-[#F6F1E8] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>View live order tracking</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#0B6B4B]" />
                </Link>
              )}

              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  showToast(`Thanks for shopping with ${businessName} 💚`);
                }}
                className="w-full mt-2.5 py-3 font-bold text-[13px] text-[#4A4540] hover:text-[#14110F] cursor-pointer"
              >
                Done
              </button>
            </div>
          )}
        </div>

        {/* Product Share Modal (Link + Designed Image Card) */}
        {shareProduct && (
          <ProductShareModal
            isOpen={Boolean(shareProduct)}
            onClose={() => setShareProduct(null)}
            product={{
              name: shareProduct.name,
              slug: shareProduct.slug,
              priceKobo: shareProduct.priceKobo,
              imageUrl: shareProduct.images[0]?.url,
              category: shareProduct.category,
            }}
            businessName={businessName}
            storeSlug={storeSlug}
          />
        )}

        {/* Top Confirmation Toast */}
        <div
          aria-live="polite"
          className={`fixed top-[18px] left-1/2 -translate-x-1/2 bg-[#14110F] text-white text-[12.5px] font-bold px-[18px] py-[11px] rounded-[14px] shadow-lg z-[60] whitespace-nowrap transition-transform duration-350 pointer-events-none ${
            toastMsg ? "translate-y-0" : "-translate-y-28"
          }`}
        >
          {toastMsg}
        </div>

        {activeSheet === null && (
          <StorefrontFloatingWhatsapp
            whatsappNumber={whatsappNumber}
            phoneNumber={phoneNumber}
            businessName={businessName}
            bottomOffsetClass={hasBagBar ? "bottom-24" : "bottom-6"}
          />
        )}
      </div>
    </div>
  );
}

export function StorefrontCatalogClient(props: StorefrontCatalogClientProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <StorefrontCatalogInner {...props} />
    </CartProvider>
  );
}
