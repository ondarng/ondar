import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockGetCurrentMerchant,
  mockLoadMerchantDebts,
  mockDebtFindFirst,
  mockDebtCreate,
  mockDebtUpdate,
  mockDebtPaymentCreate,
  mockDebtDeleteMany,
  mockTransaction,
} = vi.hoisted(() => ({
  mockGetCurrentMerchant: vi.fn(),
  mockLoadMerchantDebts: vi.fn(),
  mockDebtFindFirst: vi.fn(),
  mockDebtCreate: vi.fn(),
  mockDebtUpdate: vi.fn(),
  mockDebtPaymentCreate: vi.fn(),
  mockDebtDeleteMany: vi.fn(),
  mockTransaction: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getCurrentMerchant: mockGetCurrentMerchant,
}));

vi.mock("@/lib/debts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/debts")>();
  return {
    ...actual,
    loadMerchantDebts: mockLoadMerchantDebts,
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    debtRecord: {
      findFirst: mockDebtFindFirst,
      create: mockDebtCreate,
      update: mockDebtUpdate,
      deleteMany: mockDebtDeleteMany,
    },
    debtPayment: {
      create: mockDebtPaymentCreate,
    },
    $transaction: mockTransaction,
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/s/test-store",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: any) =>
    React.createElement("a", { href: typeof href === "string" ? href : "/", ...props }, children),
}));

vi.mock("@/context/CartContext", () => ({
  useCart: () => ({
    items: [],
    addItem: vi.fn(),
    removeItem: vi.fn(),
    updateQuantity: vi.fn(),
    clearCart: vi.fn(),
    totalItems: 0,
    subtotalKobo: 0,
  }),
}));

import { GET as getDebts, POST as postDebt } from "@/app/api/debts/route";
import { PATCH as patchDebt, DELETE as deleteDebt } from "@/app/api/debts/[id]/route";
import {
  StorefrontCatalogClient,
  type CatalogProduct,
} from "@/components/storefront/customer/StorefrontCatalogClient";
import { ElectronicsCatalogClient } from "@/components/storefront/customer/ElectronicsCatalogClient";
import { FashionCatalogClient } from "@/components/storefront/customer/FashionCatalogClient";
import { LuxeFashionCatalogClient } from "@/components/storefront/customer/LuxeFashionCatalogClient";
import { FoodCatalogClient } from "@/components/storefront/customer/FoodCatalogClient";

function makeProducts(count: number, opts?: { longName?: boolean; missingImages?: boolean }): CatalogProduct[] {
  return Array.from({ length: count }, (_, i) => {
    const idx = i + 1;
    const baseName = opts?.longName
      ? `Extra Long Luxury Handcrafted Nigerian Product Name Variant ${idx} `.repeat(4).trim()
      : `Sample Product ${idx}`;
    return {
      id: `prod-${idx}`,
      slug: `sample-product-${idx}`,
      name: baseName,
      description: `Description for product ${idx}`,
      priceKobo: String(500000 + idx * 10000),
      compareAtKobo: idx % 2 === 0 ? String(700000 + idx * 10000) : null,
      category: idx % 2 === 0 ? "Featured" : "New Arrivals",
      available: 10,
      stockOnHand: 10,
      stockReserved: 0,
      isOutOfStockManual: false,
      lowStockThreshold: 3,
      trackStock: true,
      isFeatured: idx <= 2,
      images: opts?.missingImages
        ? []
        : [{ id: `img-${idx}`, url: `https://example.com/product-${idx}.jpg` }],
      variants: [],
    };
  });
}

describe("Day 6 Debt Book security & BigInt arithmetic", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTransaction.mockImplementation(async (cb: (tx: any) => Promise<any>) =>
      cb({
        debtPayment: { create: mockDebtPaymentCreate },
        debtRecord: { update: mockDebtUpdate },
      })
    );
  });

  it("isolates debt records by merchantId on GET, PATCH, and DELETE", async () => {
    mockGetCurrentMerchant.mockResolvedValue({ id: "merchant-a" });
    mockLoadMerchantDebts.mockResolvedValue([]);
    await getDebts();
    expect(mockLoadMerchantDebts).toHaveBeenCalledWith("merchant-a");

    mockDebtFindFirst.mockResolvedValue(null);
    const patchRes = await patchDebt(
      new Request("http://localhost/api/debts/debt-b", {
        method: "PATCH",
        body: JSON.stringify({ paymentAmountKobo: 5000 }),
      }) as any,
      { params: Promise.resolve({ id: "debt-b" }) }
    );
    expect(patchRes.status).toBe(404);
    expect(mockDebtFindFirst).toHaveBeenCalledWith({
      where: { id: "debt-b", merchantId: "merchant-a" },
    });

    mockDebtDeleteMany.mockResolvedValue({ count: 0 });
    const delRes = await deleteDebt(
      new Request("http://localhost/api/debts/debt-b", { method: "DELETE" }) as any,
      { params: Promise.resolve({ id: "debt-b" }) }
    );
    expect(delRes.status).toBe(404);
    expect(mockDebtDeleteMany).toHaveBeenCalledWith({
      where: { id: "debt-b", merchantId: "merchant-a" },
    });
  });

  it("accumulates payment sums using BigInt accurately", async () => {
    mockGetCurrentMerchant.mockResolvedValue({ id: "merchant-a" });
    const existingTotal = BigInt("900719925474099100");
    const existingPaid = BigInt("500000000000000000");
    const addPayment = 10000000;

    mockDebtFindFirst.mockResolvedValue({
      id: "debt-1",
      merchantId: "merchant-a",
      totalAmountKobo: existingTotal,
      paidAmountKobo: existingPaid,
      status: "PARTIAL",
    });

    mockDebtUpdate.mockImplementation(async ({ data }: any) => ({
      id: "debt-1",
      customerName: "Ada",
      customerPhone: null,
      description: "Bulk order",
      totalAmountKobo: existingTotal,
      paidAmountKobo: data.paidAmountKobo,
      dueDate: null,
      status: data.status,
      note: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      payments: [],
    }));

    const res = await patchDebt(
      new Request("http://localhost/api/debts/debt-1", {
        method: "PATCH",
        body: JSON.stringify({ paymentAmountKobo: addPayment }),
      }) as any,
      { params: Promise.resolve({ id: "debt-1" }) }
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.debt.paidAmountKobo).toBe((existingPaid + BigInt(addPayment)).toString());
    expect(body.debt.remainingKobo).toBe(
      (existingTotal - (existingPaid + BigInt(addPayment))).toString()
    );
  });

  it("rejects overpayment and negative/zero amounts on POST and PATCH", async () => {
    mockGetCurrentMerchant.mockResolvedValue({ id: "merchant-a" });

    const negCreate = await postDebt(
      new Request("http://localhost/api/debts", {
        method: "POST",
        body: JSON.stringify({
          customerName: "Ada",
          description: "Dress",
          totalAmountKobo: -500,
        }),
      }) as any
    );
    expect(negCreate.status).toBe(400);

    const negDeposit = await postDebt(
      new Request("http://localhost/api/debts", {
        method: "POST",
        body: JSON.stringify({
          customerName: "Ada",
          description: "Dress",
          totalAmountKobo: 10000,
          initialPaidKobo: -100,
        }),
      }) as any
    );
    expect(negDeposit.status).toBe(400);

    const overCreate = await postDebt(
      new Request("http://localhost/api/debts", {
        method: "POST",
        body: JSON.stringify({
          customerName: "Ada",
          description: "Dress",
          totalAmountKobo: 10000,
          initialPaidKobo: 15000,
        }),
      }) as any
    );
    expect(overCreate.status).toBe(400);

    mockDebtFindFirst.mockResolvedValue({
      id: "debt-1",
      merchantId: "merchant-a",
      totalAmountKobo: BigInt(10000),
      paidAmountKobo: BigInt(6000),
      status: "PARTIAL",
    });

    const negPatch = await patchDebt(
      new Request("http://localhost/api/debts/debt-1", {
        method: "PATCH",
        body: JSON.stringify({ paymentAmountKobo: -200 }),
      }) as any,
      { params: Promise.resolve({ id: "debt-1" }) }
    );
    expect(negPatch.status).toBe(400);

    const overPatch = await patchDebt(
      new Request("http://localhost/api/debts/debt-1", {
        method: "PATCH",
        body: JSON.stringify({ paymentAmountKobo: 5000 }),
      }) as any,
      { params: Promise.resolve({ id: "debt-1" }) }
    );
    expect(overPatch.status).toBe(400);
  });
});

describe("Day 6 Storefront 5-template render matrix", () => {
  const baseProps = {
    businessName: "Ada's Lagos Store",
    storeSlug: "adas-store",
    description: "Quality Nigerian fashion and essentials",
    announcementText: "Free Lagos delivery above 50k",
    logoUrl: null,
    city: "Lagos",
    state: "Lagos",
    pickupAddress: "14 Admiralty Way, Lekki",
    whatsappNumber: "2348012345678",
    phoneNumber: "08012345678",
    instagram: "adasstore",
    tiktok: "adasstore",
    twitter: "adasstore",
    returnPolicy: "7-day return policy",
    deliveryCoverage: "Lagos & Nationwide",
    deliveryEnabled: true,
    pickupEnabled: true,
    shippingRates: [],
    initialBankDetails: null,
  };

  const templates: Array<{ name: string; Component: React.ComponentType<any> }> = [
    { name: "Ondar Minimal (default)", Component: StorefrontCatalogClient },
    { name: "Luxe Fashion", Component: LuxeFashionCatalogClient },
    { name: "Classic Fashion", Component: FashionCatalogClient },
    { name: "Mama's Kitchen (food)", Component: FoodCatalogClient },
    { name: "Cyber Tech (electronics)", Component: ElectronicsCatalogClient },
  ];

  const cases = [
    { label: "0 products", products: makeProducts(0) },
    { label: "1 product", products: makeProducts(1) },
    { label: "50 products", products: makeProducts(50) },
    { label: "long names & missing images", products: makeProducts(3, { longName: true, missingImages: true }) },
  ];

  for (const tpl of templates) {
    for (const c of cases) {
      it(`renders ${tpl.name} with ${c.label}`, () => {
        const html = renderToStaticMarkup(
          React.createElement(tpl.Component, {
            ...baseProps,
            products: c.products,
          })
        );
        expect(html).toContain("Ada&#x27;s Lagos Store");
        if (c.products.length > 0) {
          expect(html).toContain(c.products[0].name);
        }
      });
    }
  }
});
