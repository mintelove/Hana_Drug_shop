import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../hooks/useSocket";
import { formatCurrency } from "../utils/currency";
import { useI18n } from "../context/I18nContext";
import { useSellingMode } from "../context/SellingModeContext";
import { calculatePeriodDates, formatLocalDate, SALES_PERIOD_OPTIONS } from "../utils/datePeriods";
import { PageLoader } from "../components/PageLoader";
import { StatCard } from "../components/StatCard";
import { HanaLogo } from "../components/HanaLogo";
import { ReceiptModal } from "../components/ReceiptModal";
import { LivingHeartbeat } from "../components/LivingHeartbeat";
import { GlassPanel } from "../components/GlassPanel";
import { CategoryIcon } from "../components/PharmacyCategoryIcons";
import { PosTransactionToast } from "../components/PosTransactionToast";
import { MobileExpandableFilters } from "../components/MobileExpandableFilters";
import { DrillDownBanner } from "../components/DrillDownBanner";
import { formatAppliedPeriodLabel } from "../utils/dashboardDrilldown";
import { isAdminOrDev } from "../utils/roles";

const SearchIcon = () => (
  <svg className="sales-search-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
    <path d="M16 16l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 17v2a2 2 0 002 2h10a2 2 0 002-2v-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const SalesFeatureIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
  </svg>
);

const SalesRevenueIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
    <line x1="12" y1="6" x2="12" y2="8" />
    <line x1="12" y1="16" x2="12" y2="18" />
  </svg>
);

const SalesItemsIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M16 10a4 4 0 0 1-8 0" />
  </svg>
);

const InventoryBoxIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
);

export const SalesPage = () => {
  const { user } = useAuth();
  const { t, language } = useI18n();
  const {
    sellingPriceMode,
    salesmanVisibilityDays,
    minAllowedDate,
    maxAllowedDate
  } = useSellingMode();
  const navigate = useNavigate();
  const isSalesman = user?.role === "salesman";

  const clampSalesmanDate = useCallback(
    (val) => {
      if (!val || !isSalesman) return val;
      if (minAllowedDate && val < minAllowedDate) return minAllowedDate;
      if (maxAllowedDate && val > maxAllowedDate) return maxAllowedDate;
      return val;
    },
    [isSalesman, minAllowedDate, maxAllowedDate]
  );

  const isFixedPriceMode = sellingPriceMode === "fixed";

  // Catalog & POS Cart State
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]); // [{ product, quantity, manualPrice }]
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [vatOption, setVatOption] = useState("without");
  const [checkingOut, setCheckingOut] = useState(false);

  // POS Display Mode (Option A: "list" [default] | Option B: "dropdown") — per-user local preference
  const posModeStorageKey = useMemo(
    () => `hana_pos_display_mode_${user?._id || user?.id || "guest"}`,
    [user?._id, user?.id]
  );
  const [posDisplayMode, setPosDisplayMode] = useState(() => {
    try {
      const saved = localStorage.getItem(
        `hana_pos_display_mode_${user?._id || user?.id || "guest"}`
      );
      return saved === "dropdown" ? "dropdown" : "list";
    } catch {
      return "list";
    }
  });
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [lastPickedProductId, setLastPickedProductId] = useState("");
  const posListSearchInputRef = useRef(null);
  const dropdownWrapRef = useRef(null);
  const dropdownSearchInputRef = useRef(null);
  const dropdownTriggerRef = useRef(null);

  // Sales History & Filters (initialized directly from URL searchParams for Dashboard drill-downs)
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFromDash = searchParams.get("from") === "dashboard";
  const initialUrlDate = searchParams.get("date") || "";
  const initialUrlStart = searchParams.get("startDate") || "";
  const initialUrlEnd = searchParams.get("endDate") || "";
  const initialUrlPeriod = searchParams.get("period");
  const initialUrlVat = searchParams.get("vatFilter");

  const [sales, setSales] = useState([]);
  const [allSalesForCards, setAllSalesForCards] = useState([]);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [periodFilter, setPeriodFilter] = useState(() => {
    if (initialFromDash && initialUrlPeriod !== null) {
      return initialUrlPeriod === "all" ? "" : initialUrlPeriod;
    }
    if (initialUrlDate || initialUrlStart || initialUrlEnd) return "custom";
    return "today";
  });
  const [dateFilter, setDateFilter] = useState(() => {
    if (initialFromDash) return initialUrlDate;
    if (initialUrlStart || initialUrlEnd) return "";
    return formatLocalDate(new Date());
  });
  const [startDate, setStartDate] = useState(() => initialUrlStart);
  const [endDate, setEndDate] = useState(() => initialUrlEnd);
  const [summary, setSummary] = useState({ totalItemsSold: 0, totalSalesAmount: 0, totalTransactions: 0 });
  const [vatFilter, setVatFilter] = useState(() => initialUrlVat || "without");
  const [activeOnlyFilter, setActiveOnlyFilter] = useState(() => searchParams.get("activeOnly") === "true");
  const [posToast, setPosToast] = useState(null);
  const [highlightId, setHighlightId] = useState("");
  const [txPage, setTxPage] = useState(1);
  const txPageSize = 25;
  const transactionsSectionRef = useRef(null);

  const drillDownKpi = searchParams.get("from") === "dashboard" ? (searchParams.get("kpi") || "") : "";

  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [lastCompletedSale, setLastCompletedSale] = useState(null);

  useEffect(() => {
    const q = searchParams.get("search") || location.state?.transactionId || location.state?.highlightId;
    if (q) {
      setSearch(q);
      setHighlightId(q);
      setPeriodFilter("");
      setDateFilter("");
      setStartDate("");
      setEndDate("");
      setVatFilter("all");
      return;
    }
    if (searchParams.get("from") === "dashboard") {
      const d = searchParams.get("date") || "";
      const sd = searchParams.get("startDate") || "";
      const ed = searchParams.get("endDate") || "";
      const p = searchParams.get("period");
      const vf = searchParams.get("vatFilter") || "all";
      setDateFilter(d);
      setStartDate(sd);
      setEndDate(ed);
      setPeriodFilter(p === "all" ? "" : (p || (d || sd || ed ? "custom" : "")));
      setVatFilter(vf);
      setActiveOnlyFilter(searchParams.get("activeOnly") === "true");
    }
  }, [searchParams, location.state]);

  const fetchCardsData = useCallback(async () => {
    try {
      const res = await api.get("/sales", {
        params: { vatFilter, ...(activeOnlyFilter ? { activeOnly: "true" } : {}) }
      });
      setAllSalesForCards(res.data.sales || []);
    } catch {
      // silent
    }
  }, [vatFilter, activeOnlyFilter]);

  const fetchData = useCallback(async (isInitial = false) => {
    if (isInitial) {
      setInitialLoading(true);
      setLoadError("");
    }
    const params = {};
    if (dateFilter) params.date = dateFilter;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    params.vatFilter = vatFilter;
    if (activeOnlyFilter) params.activeOnly = "true";

    try {
      const [salesRes, categoriesRes, productsRes] = await Promise.all([
        api.get("/sales", { params }),
        api.get("/categories"),
        api.get("/products")
      ]);
      setSales(salesRes.data.sales || []);
      setSummary(salesRes.data.summary || { totalItemsSold: 0, totalSalesAmount: 0, totalTransactions: 0 });
      setCategories(categoriesRes.data || []);
      setProducts(productsRes.data || []);
      setLoadError("");
    } catch (err) {
      if (isInitial) {
        setLoadError("Unable to load sales data.");
      }
    } finally {
      if (isInitial) {
        setInitialLoading(false);
      }
    }
  }, [dateFilter, startDate, endDate, vatFilter, activeOnlyFilter]);

  useEffect(() => {
    fetchData(true);
    fetchCardsData();
  }, [fetchData, fetchCardsData]);

  // Smoothly land user on transactions table when drilled down from Dashboard KPI
  useEffect(() => {
    if (!initialLoading && drillDownKpi && transactionsSectionRef.current) {
      transactionsSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [initialLoading, drillDownKpi]);

  useEffect(() => {
    setTxPage(1);
  }, [search, dateFilter, startDate, endDate, vatFilter, activeOnlyFilter]);

  useSocket("stock:update", () => {
    fetchData(false);
    fetchCardsData();
  });

  // Sync cart items with latest product stock & price data whenever products refresh
  useEffect(() => {
    if (!products.length) return;
    const prodMap = new Map(products.map((p) => [p._id, p]));
    setCart((prev) =>
      prev
        .map((item) => {
          const latest = prodMap.get(item.product._id);
          if (!latest || latest.quantity <= 0) return null;
          return {
            ...item,
            product: latest,
            quantity: Math.min(item.quantity, latest.quantity)
          };
        })
        .filter(Boolean)
    );
  }, [products]);

  const categoryMetaMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[c.name] = c;
    });
    return map;
  }, [categories]);

  const getSellableQty = useCallback((product) => {
    if (!product) return 0;
    if (product.batchSummary && typeof product.batchSummary.sellableQuantity === "number") {
      return Math.max(0, product.batchSummary.sellableQuantity);
    }
    return Math.max(0, Number(product.quantity) || 0);
  }, []);

  // Stocked drugs count per category for category chips (non-expired eligible stock)
  const stockedCategoryCounts = useMemo(() => {
    const counts = {};
    products.forEach((p) => {
      if (getSellableQty(p) > 0 && p.category) {
        counts[p.category] = (counts[p.category] || 0) + 1;
      }
    });
    return counts;
  }, [products, getSellableQty]);

  // Fast searchable catalog (prioritizing non-expired stocked drugs, keeping search across name, generic, strength)
  const stockedProducts = useMemo(
    () => products.filter((p) => getSellableQty(p) > 0),
    [products, getSellableQty]
  );

  const filteredCatalog = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return stockedProducts.filter((p) => {
      if (selectedCategory && p.category !== selectedCategory) return false;
      if (q) {
        const hay = `${p.name || ""} ${p.genericName || ""} ${p.brandName || ""} ${p.strength || ""} ${p.dosageForm || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stockedProducts, selectedCategory, productSearch]);

  const outOfStockSearchMatches = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return 0;
    return products.filter((p) => {
      if (getSellableQty(p) > 0) return false;
      if (selectedCategory && p.category !== selectedCategory) return false;
      const hay = `${p.name || ""} ${p.genericName || ""} ${p.strength || ""}`.toLowerCase();
      return hay.includes(q);
    }).length;
  }, [products, productSearch, selectedCategory, getSellableQty]);

  const expiredBlockedSearchMatches = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return 0;
    return products.filter((p) => {
      if (getSellableQty(p) > 0) return false;
      if ((p.batchSummary?.expiredQuantity || 0) <= 0) return false;
      if (selectedCategory && p.category !== selectedCategory) return false;
      const hay = `${p.name || ""} ${p.genericName || ""} ${p.strength || ""}`.toLowerCase();
      return hay.includes(q);
    }).length;
  }, [products, productSearch, selectedCategory, getSellableQty]);

  // Sync per-user POS display preference when user context resolves
  useEffect(() => {
    try {
      const saved = localStorage.getItem(posModeStorageKey);
      if (saved === "dropdown" || saved === "list") {
        setPosDisplayMode(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, [posModeStorageKey]);

  const switchPosDisplayMode = (mode) => {
    const next = mode === "dropdown" ? "dropdown" : "list";
    setPosDisplayMode(next);
    setDropdownOpen(false);
    try {
      localStorage.setItem(posModeStorageKey, next);
    } catch {
      // Ignore storage errors
    }
  };

  // Close searchable dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutside = (e) => {
      if (dropdownWrapRef.current && !dropdownWrapRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [dropdownOpen]);

  // Focus dropdown search box when opened & reset keyboard highlight index on filter change
  useEffect(() => {
    if (dropdownOpen) {
      setHighlightedIdx(0);
      const id = requestAnimationFrame(() => {
        dropdownSearchInputRef.current?.focus();
      });
      return () => cancelAnimationFrame(id);
    }
  }, [dropdownOpen]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [productSearch, selectedCategory]);

  // Quick "/" keyboard shortcut to jump directly to POS search in either display mode
  useEffect(() => {
    const onGlobalKey = (e) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      if (posDisplayMode === "dropdown") {
        setDropdownOpen(true);
        requestAnimationFrame(() => dropdownSearchInputRef.current?.focus());
      } else {
        posListSearchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [posDisplayMode]);

  // Cart Operations
  const getCartEntry = (productId) => cart.find((c) => c.product._id === productId);

  const getDisplayDrugLabel = (product) => {
    const norm = (s) => (s || "").toLowerCase().replace(/\s+/g, "");
    const nameHasStrength =
      product.strength &&
      norm(product.name).includes(norm(product.strength));
    return [product.name, !nameHasStrength ? product.strength : ""].filter(Boolean).join(" ");
  };

  const canSelectProduct = (product) => {
    const sellable = getSellableQty(product);
    if (sellable <= 0) return false;
    const minPrice = Number(product.minSellingPrice) || 0;
    if (isFixedPriceMode && minPrice <= 0) return false;
    const cartEntry = getCartEntry(product._id);
    if (cartEntry && cartEntry.quantity >= sellable) return false;
    return true;
  };

  const handleSelectDropdownProduct = (product) => {
    if (!canSelectProduct(product)) return;
    addToCart(product);
    setLastPickedProductId(product._id);
    setProductSearch("");
    setDropdownOpen(false);
  };

  const handleDropdownKeyDown = (e) => {
    if (e.key === "Escape") {
      if (dropdownOpen) {
        e.preventDefault();
        setDropdownOpen(false);
        dropdownTriggerRef.current?.focus();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!dropdownOpen) {
        setDropdownOpen(true);
        return;
      }
      if (filteredCatalog.length > 0) {
        setHighlightedIdx((prev) => (prev + 1) % filteredCatalog.length);
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!dropdownOpen) {
        setDropdownOpen(true);
        return;
      }
      if (filteredCatalog.length > 0) {
        setHighlightedIdx((prev) => (prev - 1 + filteredCatalog.length) % filteredCatalog.length);
      }
      return;
    }

    if (e.key === "Enter" && dropdownOpen) {
      const target = filteredCatalog[highlightedIdx];
      if (target && canSelectProduct(target)) {
        e.preventDefault();
        handleSelectDropdownProduct(target);
      }
    }
  };

  const lastPickedProduct = useMemo(
    () => (lastPickedProductId ? products.find((p) => p._id === lastPickedProductId) || null : null),
    [products, lastPickedProductId]
  );

  const addToCart = (product) => {
    setError("");
    const sellable = getSellableQty(product);
    if (sellable <= 0) {
      if ((product.batchSummary?.expiredQuantity || 0) > 0) {
        setError(`Cannot sell "${product.name}": all remaining stock is expired and blocked.`);
      }
      return;
    }

    if (isFixedPriceMode && !(Number(product.minSellingPrice) > 0)) {
      setError(
        `Minimum selling price is not configured for "${product.name}". Please ask the Admin to configure its price in Drug Stock Management.`
      );
      return;
    }

    setCart((prev) => {
      const existing = prev.find((c) => c.product._id === product._id);
      if (existing) {
        if (existing.quantity >= sellable) return prev;
        return prev.map((c) =>
          c.product._id === product._id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          product,
          quantity: 1,
          manualPrice: ""
        }
      ];
    });
  };

  const updateCartQuantity = (productId, nextQty) => {
    setError("");
    setCart((prev) =>
      prev.map((item) => {
        if (item.product._id !== productId) return item;
        const maxStock = getSellableQty(item.product) || 1;
        const clamped = Math.max(1, Math.min(maxStock, Number(nextQty) || 1));
        return { ...item, quantity: clamped };
      })
    );
  };

  const updateCartManualPrice = (productId, priceStr) => {
    if (isFixedPriceMode) return;
    setError("");
    setCart((prev) =>
      prev.map((item) => (item.product._id === productId ? { ...item, manualPrice: priceStr } : item))
    );
  };

  const removeFromCart = (productId) => {
    setError("");
    setCart((prev) => prev.filter((item) => item.product._id !== productId));
  };

  // Cart Financial Totals
  const cartSummary = useMemo(() => {
    let totalUnits = 0;
    let subtotal = 0;

    cart.forEach((item) => {
      const qty = Number(item.quantity) || 0;
      const unitPrice = isFixedPriceMode
        ? (Number(item.product.minSellingPrice) || 0)
        : (Number(item.manualPrice) || 0);
      totalUnits += qty;
      subtotal += unitPrice * qty;
    });

    subtotal = Number(subtotal.toFixed(2));
    const vatAmount = vatOption === "with" ? Number((subtotal * 0.15).toFixed(2)) : 0;
    const grandTotal = Number((subtotal + vatAmount).toFixed(2));

    return { totalUnits, subtotal, vatAmount, grandTotal };
  }, [cart, isFixedPriceMode, vatOption]);

  const dismissPosToast = useCallback(() => {
    setPosToast(null);
  }, []);

  const showTransactionError = (msg) => {
    setError(msg);
    setPosToast({
      id: `${Date.now()}-err`,
      type: "error",
      title: "Transaction Failed",
      message: msg
    });
  };

  // Cart Checkout Execution (Preserves original POST /api/sales per-item contract & validation)
  const onCheckoutCart = async (e) => {
    e?.preventDefault?.();
    setError("");
    setPosToast(null);

    if (cart.length === 0) {
      showTransactionError("Please add at least one drug to the cart before checkout.");
      return;
    }

    // Validate all line items up front
    for (const item of cart) {
      const p = item.product;
      const minPrice = Number(p.minSellingPrice) || 0;
      const sellable = getSellableQty(p);

      if (item.quantity < 1 || item.quantity > sellable) {
        showTransactionError(`Invalid quantity for "${p.name}". Eligible non-expired stock: ${sellable}.`);
        return;
      }

      if (isFixedPriceMode) {
        if (minPrice <= 0) {
          showTransactionError(
            `Minimum selling price is not configured for "${p.name}". Please ask the Admin to configure its price before selling in Fixed Selling Price mode.`
          );
          return;
        }
      } else {
        const trimmed = String(item.manualPrice ?? "").trim();
        if (trimmed === "") {
          showTransactionError(`Please enter a selling price for "${p.name}".`);
          return;
        }
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed) || parsed <= 0) {
          showTransactionError(`Selling price for "${p.name}" must be a valid positive number.`);
          return;
        }
        if (minPrice > 0 && parsed < minPrice) {
          showTransactionError(
            `Selling price cannot be below the minimum selling price of ${minPrice} ETB. Please enter a price equal to or higher than ${minPrice} ETB.`
          );
          return;
        }
      }
    }

    setCheckingOut(true);
    const completedSales = [];
    const remainingCart = [...cart];
    const submittedVat = vatOption === "with";

    try {
      for (const item of cart) {
        const priceToSubmit = isFixedPriceMode
          ? Number(item.product.minSellingPrice)
          : Number(item.manualPrice);

        const res = await api.post("/sales", {
          productId: item.product._id,
          quantity: Number(item.quantity),
          sellingPrice: priceToSubmit,
          vatApplied: submittedVat
        });

        completedSales.push(res.data);
        const idx = remainingCart.findIndex((r) => r.product._id === item.product._id);
        if (idx !== -1) remainingCart.splice(idx, 1);
      }

      let receiptBundle = null;
      if (completedSales.length > 0) {
        receiptBundle =
          completedSales.length === 1
            ? {
              ...completedSales[0],
              salesmanName: user?.name || t("common.na")
            }
            : {
              ...completedSales[0],
              items: completedSales,
              salesmanName: user?.name || t("common.na")
            };
        setLastCompletedSale(receiptBundle);

        const receiptId = String(receiptBundle._id || "").slice(-8).toUpperCase() || "POS-0001";
        const totalPaid = Number(
          completedSales
            .reduce(
              (sum, s) =>
                sum +
                Number(
                  s?.total_price ??
                    Number(s?.unit_price || 0) * Number(s?.quantity || 1)
                ),
              0
            )
            .toFixed(2)
        );
        const totalUnitsConfirmed = completedSales.reduce(
          (sum, s) => sum + Number(s?.quantity || 0),
          0
        );
        const itemSummary =
          completedSales.length === 1
            ? `${completedSales[0]?.product_name || cart[0]?.product?.name || "Drug"} × ${totalUnitsConfirmed}`
            : `${completedSales.length} drugs (${totalUnitsConfirmed} units) dispensed`;
        const paymentStatus = submittedVat ? "Paid (15% VAT)" : "Paid (Standard)";
        const timestamp = new Date(receiptBundle.createdAt || Date.now()).toLocaleString(
          language === "am" ? "am-ET" : "en-US",
          { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }
        );

        setPosToast({
          id: `${Date.now()}-${receiptId}`,
          type: "success",
          title: "Sale Completed Successfully!",
          receiptId,
          totalPaid,
          paymentStatus,
          timestamp,
          itemSummary,
          saleBundle: receiptBundle
        });
      }

      setCart([]);
      setVatOption("without");
      setMobileCartOpen(false);
      await Promise.all([fetchData(false), fetchCardsData()]);
    } catch (err) {
      setCart(remainingCart);
      await fetchData(false);
      showTransactionError(err.response?.data?.message || t("sales.failedComplete") || "Failed to complete sale.");
    } finally {
      setCheckingOut(false);
    }
  };

  // Summary helpers for KPI Dashboard Cards
  const getSalePrice = (s) => (typeof s.total_price === "number" ? s.total_price : Number(s.total_price || 0));

  const todaySummary = useMemo(() => {
    const now = new Date();
    const list = allSalesForCards.filter((s) => new Date(s.createdAt).toDateString() === now.toDateString());
    const total = list.reduce((sum, s) => sum + getSalePrice(s), 0);
    return { total, count: list.length };
  }, [allSalesForCards]);

  const last7DaysSparkline = useMemo(() => {
    const days = [];
    const today = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      days.push({ key: d.toDateString(), total: 0 });
    }
    const dayMap = new Map(days.map((d) => [d.key, d]));
    allSalesForCards.forEach((s) => {
      const key = new Date(s.createdAt).toDateString();
      const entry = dayMap.get(key);
      if (entry) entry.total += getSalePrice(s);
    });
    return days.map((d) => Number(d.total.toFixed(2)));
  }, [allSalesForCards]);

  const inventoryStats = useMemo(() => {
    const totalProducts = products.length;
    const inStockCount = stockedProducts.length;
    const healthyCount = products.filter((p) => (p.quantity || 0) >= (p.lowStockThreshold || 5)).length;
    const totalUnits = products.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
    const healthyPct = totalProducts > 0 ? Math.round((healthyCount / totalProducts) * 100) : 100;
    return { totalProducts, inStockCount, totalUnits, healthyPct };
  }, [products, stockedProducts.length]);

  const avgBasketValue = summary.totalTransactions > 0 ? summary.totalSalesAmount / summary.totalTransactions : 0;
  const avgItemsPerTx = summary.totalTransactions > 0 ? (summary.totalItemsSold / summary.totalTransactions).toFixed(1) : "0.0";

  const handlePeriodChange = (newPeriod) => {
    setPeriodFilter(newPeriod);
    if (!newPeriod) {
      if (isSalesman) {
        setDateFilter("");
        setStartDate(minAllowedDate || "");
        setEndDate(maxAllowedDate || "");
      } else {
        setDateFilter("");
        setStartDate("");
        setEndDate("");
      }
      return;
    }
    const bounds = calculatePeriodDates(newPeriod);
    if (newPeriod === "today") {
      setDateFilter(clampSalesmanDate(bounds.date));
      setStartDate("");
      setEndDate("");
    } else {
      setDateFilter("");
      setStartDate(clampSalesmanDate(bounds.startDate));
      setEndDate(clampSalesmanDate(bounds.endDate));
    }
  };

  const activePeriodLabel = useMemo(() => {
    const found = SALES_PERIOD_OPTIONS.find((o) => o.value === periodFilter);
    return found ? found.label : (dateFilter || startDate ? "Custom Period" : "");
  }, [periodFilter, dateFilter, startDate]);

  const periodSalesCardMeta = useMemo(() => {
    switch (periodFilter) {
      case "today":
        return {
          title: "TODAY'S SALES",
          badge: "Today",
          value: summary.totalSalesAmount,
          sub: `${summary.totalTransactions} transactions completed today`
        };
      case "this_week":
        return {
          title: "THIS WEEK'S SALES",
          badge: "This Week",
          value: summary.totalSalesAmount,
          sub: `${summary.totalTransactions} transactions this week`
        };
      case "this_month":
        return {
          title: "THIS MONTH'S SALES",
          badge: "This Month",
          value: summary.totalSalesAmount,
          sub: `${summary.totalTransactions} transactions this month`
        };
      case "last_month":
        return {
          title: "LAST MONTH'S SALES",
          badge: "Last Month",
          value: summary.totalSalesAmount,
          sub: `${summary.totalTransactions} transactions last month`
        };
      default:
        return {
          title: "TODAY'S SALES",
          badge: "Live Today",
          value: todaySummary.total,
          sub: `${todaySummary.count} transactions completed today`
        };
    }
  }, [periodFilter, summary, todaySummary]);

  const filteredSales = useMemo(() => {
    if (!search.trim()) return sales;
    const q = search.toLowerCase().trim();
    return sales.filter((sale) => {
      const productMatch = (sale.product_name || "").toLowerCase().includes(q);
      const salesmanMatch = (sale.salesman_id?.name || "").toLowerCase().includes(q);
      const idMatch = (sale._id || "").toLowerCase().includes(q);
      const dateStr = new Date(sale.createdAt).toLocaleString(language === "am" ? "am-ET" : "en-US").toLowerCase();
      return productMatch || salesmanMatch || idMatch || dateStr.includes(q);
    });
  }, [sales, search, language]);

  const onExport = (format) => {
    const params = new URLSearchParams();
    if (dateFilter) params.set("date", dateFilter);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    params.set("vatFilter", vatFilter);
    if (activeOnlyFilter) params.set("activeOnly", "true");

    const token = localStorage.getItem("token");
    const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
    const url = `${baseUrl}/sales/export/${format}?${params.toString()}`;

    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => res.blob())
      .then((blob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `sales_report_${new Date().toISOString().slice(0, 10)}.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(a.href);
      })
      .catch(() => {
        setError(t("sales.exportFailed"));
      });
  };

  if (initialLoading) {
    return <PageLoader loading={true} message="Please wait while pharmacy POS & sales data loads." />;
  }

  if (loadError && !sales.length) {
    return (
      <PageLoader
        loading={false}
        error={loadError}
        onRetry={() => {
          fetchData(true);
          fetchCardsData();
        }}
      />
    );
  }

  return (
    <div className="stack pos-page-root">
      {/* VIEWPORT-LEVEL PORTAL TRANSACTION CONFIRMATION & ERROR BANNER */}
      <PosTransactionToast
        toast={posToast}
        onDismiss={dismissPosToast}
        onPrintReceipt={(bundle) => setActiveReceipt(bundle)}
      />

      {/* SIGNATURE GLASS POS HERO HEADER */}
      <GlassPanel tier="high" className="pharmacy-hero-header pharmacy-hero-header--sales">
        <div className="pharmacy-hero-header__top">
          <div className="pharmacy-page-header__brand">
            <HanaLogo variant="icon" size="md" animated={true} />
            <div>
              <div className="pharmacy-page-header__eyebrow">HANA DRUG SHOP • PHARMACY POS</div>
              <h2 className="pharmacy-hero-header__title">
                {isAdminOrDev(user?.role) ? t("sales.allSalesTitle") : t("sales.mySalesTitle")}
              </h2>
              <p className="pharmacy-hero-header__welcome">
                Operator: <strong>{user?.name || "Pharmacist"}</strong>
                <span className="pharmacy-hero-sep pharmacy-hero-subdesc">•</span>
                <span className="pharmacy-hero-subdesc">Fast Dispensing &amp; Real-Time Cart Register</span>
              </p>
            </div>
          </div>

          <div className="pharmacy-hero-header__heartbeat">
            <LivingHeartbeat size="prominent" />
          </div>

          <div className="pharmacy-hero-header__meta">
            <div className="row" style={{ gap: "0.55rem", alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
              <span className={`selling-mode-pill selling-mode-pill--${sellingPriceMode}`}>
                <span className="selling-mode-pill__dot" />
                {isFixedPriceMode ? "Fixed Selling Price Mode" : "Manual Price Entry Mode"}
              </span>
              <span className="pos-live-pill">
                <span className="pos-live-dot" />
                Live POS Active
              </span>
              {lastCompletedSale && (
                <button
                  type="button"
                  className="btn pos-receipt-header-btn"
                  style={{ padding: "0.42rem 0.9rem", fontSize: "0.82rem", minHeight: "34px" }}
                  onClick={() => setActiveReceipt(lastCompletedSale)}
                >
                  Print Last Receipt
                </button>
              )}
            </div>
          </div>
        </div>
      </GlassPanel>

      {error ? (
        <div className="fpm-feedback fpm-feedback--error" role="alert">
          {error}
        </div>
      ) : null}

      {/* =========================================================
          MODERN MOBILE-FIRST POS WORKSPACE (Drug Cards + Cart Drawer)
          ========================================================= */}
      <div className="pos-workspace-grid">
        {/* LEFT: MODE SWITCHER + CATEGORY CHIPS + COMPACT LIST OR DROPDOWN SELECTOR */}
        <GlassPanel tier="minimal" className="pos-catalog-pane">
          <div className="pos-catalog-controls">
            <div className="pos-display-header">
              <span className="pos-display-header__label">
                Drug Selection ({stockedProducts.length} in stock)
              </span>
              <div className="pos-display-switcher" role="group" aria-label="POS Display Mode">
                <button
                  type="button"
                  className={`pos-display-btn ${posDisplayMode === "list" ? "is-active" : ""}`}
                  aria-pressed={posDisplayMode === "list"}
                  onClick={() => switchPosDisplayMode("list")}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <line x1="8" y1="6" x2="21" y2="6" />
                    <line x1="8" y1="12" x2="21" y2="12" />
                    <line x1="8" y1="18" x2="21" y2="18" />
                    <line x1="3" y1="6" x2="3.01" y2="6" />
                    <line x1="3" y1="12" x2="3.01" y2="12" />
                    <line x1="3" y1="18" x2="3.01" y2="18" />
                  </svg>
                  <span>Compact List</span>
                </button>
                <button
                  type="button"
                  className={`pos-display-btn ${posDisplayMode === "dropdown" ? "is-active" : ""}`}
                  aria-pressed={posDisplayMode === "dropdown"}
                  onClick={() => switchPosDisplayMode("dropdown")}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="7" rx="2" />
                    <path d="M15 7.5l2 2 2-2" />
                    <path d="M6 15h12" />
                    <path d="M6 19h8" />
                  </svg>
                  <span>Dropdown Selection</span>
                </button>
              </div>
            </div>

            {posDisplayMode === "list" ? (
              <div className="pos-prominent-search">
                <svg className="pos-prominent-search__icon" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  ref={posListSearchInputRef}
                  type="text"
                  className="pos-prominent-search__input"
                  placeholder="Search drug name, generic name, or strength..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  aria-label="Search drug name, generic name, or strength"
                />
                {productSearch ? (
                  <button
                    type="button"
                    className="pos-prominent-search__clear"
                    onClick={() => {
                      setProductSearch("");
                      posListSearchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                  >
                    ✕ Clear
                  </button>
                ) : (
                  <kbd className="pos-search-kbd" title="Press / to search">/</kbd>
                )}
              </div>
            ) : (
              /* OPTION B STICKY PROMINENT DROPDOWN SEARCH TRIGGER */
              <div className="pos-dropdown-wrap" ref={dropdownWrapRef}>
                <div className="pos-dropdown-trigger-row">
                  <button
                    ref={dropdownTriggerRef}
                    type="button"
                    className={`pos-dropdown-trigger pos-prominent-trigger ${dropdownOpen ? "is-open" : ""}`}
                    aria-haspopup="listbox"
                    aria-expanded={dropdownOpen}
                    onClick={() => setDropdownOpen((open) => !open)}
                    onKeyDown={handleDropdownKeyDown}
                  >
                    <span className="pos-dropdown-trigger__left">
                      <svg className="pos-prominent-search__icon" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg>
                      <span className="pos-dropdown-trigger__text">
                        {productSearch
                          ? `Filtered: "${productSearch}"`
                          : selectedCategory
                            ? `Search or select ${selectedCategory} drug...`
                            : "Search drug name, generic name, or strength..."}
                      </span>
                    </span>
                    <span className="pos-dropdown-trigger__right">
                      <kbd className="pos-search-kbd" title="Press / to search">/</kbd>
                      <span className="pos-dropdown-count">{filteredCatalog.length}</span>
                      <svg
                        className={`pos-dropdown-chevron ${dropdownOpen ? "is-open" : ""}`}
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        aria-hidden="true"
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </span>
                  </button>
                  {productSearch && (
                    <button
                      type="button"
                      className="pos-prominent-search__clear"
                      onClick={() => setProductSearch("")}
                      aria-label="Clear search"
                    >
                      ✕ Clear
                    </button>
                  )}
                </div>

                {dropdownOpen && (
                  <>
                    <div
                      className="pos-dropdown-backdrop"
                      onClick={() => setDropdownOpen(false)}
                      aria-hidden="true"
                    />
                    <div
                      className="pos-dropdown-panel"
                      role="region"
                      aria-label="Searchable Drug Selection Dropdown"
                    >
                      <div className="pos-dropdown-panel__header">
                        <span className="pos-dropdown-panel__title">
                          Select Medicine ({filteredCatalog.length})
                        </span>
                        <button
                          type="button"
                          className="pos-dropdown-panel__close"
                          onClick={() => setDropdownOpen(false)}
                          aria-label="Close drug dropdown"
                        >
                          ✕
                        </button>
                      </div>

                      <div className="pos-dropdown-search-bar">
                        <svg className="pos-prominent-search__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                          <circle cx="11" cy="11" r="8" />
                          <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                        <input
                          ref={dropdownSearchInputRef}
                          type="text"
                          className="pos-dropdown-search-input"
                          placeholder="Search drug name, generic name, or strength..."
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                          onKeyDown={handleDropdownKeyDown}
                          aria-label="Search drugs inside dropdown"
                        />
                        {productSearch && (
                          <button
                            type="button"
                            className="dsm-clear-btn"
                            onClick={() => {
                              setProductSearch("");
                              dropdownSearchInputRef.current?.focus();
                            }}
                            aria-label="Clear dropdown search"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      {filteredCatalog.length === 0 ? (
                        <div className="pos-dropdown-empty">
                          <p style={{ margin: 0, fontWeight: 700 }}>
                            {stockedProducts.length === 0
                              ? "No stocked medicines are available for dispensing right now."
                              : "No available stocked drugs match your search."}
                          </p>
                          {outOfStockSearchMatches > 0 && (
                            <p className="muted" style={{ margin: "0.3rem 0 0", fontSize: "0.82rem" }}>
                              {expiredBlockedSearchMatches > 0
                                ? `${expiredBlockedSearchMatches} matching drug(s) have expired stock and are blocked from sale.`
                                : `${outOfStockSearchMatches} matching item(s) currently have 0 sellable stock in Drug Stock Management.`}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div
                          className="pos-dropdown-options"
                          role="listbox"
                          aria-label="Available drugs"
                        >
                          {filteredCatalog.map((product, index) => {
                            const cartEntry = getCartEntry(product._id);
                            const minPrice = Number(product.minSellingPrice) || 0;
                            const missingFixedPrice = isFixedPriceMode && minPrice <= 0;
                            const sellableQty = getSellableQty(product);
                            const isLow = sellableQty <= (product.lowStockThreshold || 5);
                            const atMaxCart = Boolean(cartEntry && cartEntry.quantity >= sellableQty);
                            const disabled = missingFixedPrice || atMaxCart || sellableQty <= 0;
                            const displayDrugLabel = getDisplayDrugLabel(product);
                            const isHighlighted = index === highlightedIdx;

                            const subtitleParts = [
                              product.genericName,
                              product.dosageForm,
                              product.category,
                              product.batchSummary?.earliestExpiryDate ? `Exp ${product.batchSummary.earliestExpiryDate}` : null
                            ].filter(Boolean);

                            return (
                              <button
                                key={product._id}
                                type="button"
                                role="option"
                                aria-selected={isHighlighted}
                                disabled={disabled}
                                className={`pos-dropdown-option ${isHighlighted ? "is-highlighted" : ""} ${cartEntry ? "is-in-cart" : ""} ${disabled ? "is-disabled" : ""}`}
                                onMouseEnter={() => setHighlightedIdx(index)}
                                onClick={() => handleSelectDropdownProduct(product)}
                              >
                                <div className="pos-dropdown-option__main">
                                  <span className="pos-dropdown-option__title">
                                    {displayDrugLabel}
                                  </span>
                                  <span className="pos-dropdown-option__meta">
                                    {subtitleParts.join(" • ") || "Pharmacy Stock"}
                                  </span>
                                </div>

                                <div className="pos-dropdown-option__right">
                                  <span className={`pos-dropdown-option__stock ${isLow ? "is-low" : "is-ok"}`}>
                                    {sellableQty} in stock
                                  </span>
                                  <span className="pos-dropdown-option__price">
                                    {missingFixedPrice ? (
                                      <span className="pos-row-missing">No Price</span>
                                    ) : isFixedPriceMode ? (
                                      formatCurrency(minPrice)
                                    ) : minPrice > 0 ? (
                                      `Min ${formatCurrency(minPrice)}`
                                    ) : (
                                      "Manual"
                                    )}
                                  </span>
                                  <span className="pos-dropdown-option__status">
                                    {missingFixedPrice
                                      ? "Locked"
                                      : atMaxCart
                                        ? `Max (${cartEntry.quantity})`
                                        : cartEntry
                                          ? `In cart: ${cartEntry.quantity} • + Add`
                                          : "+ Select"}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Touch-scrollable category filter strip */}
            <div className="pos-category-chips" role="tablist" aria-label="Filter POS catalog by category">
              <button
                type="button"
                className={`pos-cat-chip ${selectedCategory === "" ? "is-active" : ""}`}
                onClick={() => setSelectedCategory("")}
              >
                All In-Stock ({stockedProducts.length})
              </button>
              {categories.map((cat) => {
                const count = stockedCategoryCounts[cat.name] || 0;
                return (
                  <button
                    key={cat._id}
                    type="button"
                    className={`pos-cat-chip ${selectedCategory === cat.name ? "is-active" : ""}`}
                    onClick={() => setSelectedCategory(cat.name)}
                  >
                    <CategoryIcon name={cat.icon || "pill"} size={14} />
                    <span>{cat.name}</span>
                    <span className="pos-cat-chip__count">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {posDisplayMode === "dropdown" ? (
            /* OPTION B — PICKED DRUG SUMMARY & KEYBOARD HINT */
            <div className="pos-dropdown-stage">

              {lastPickedProduct && (() => {
                const pickedEntry = getCartEntry(lastPickedProduct._id);
                const canAddMore = canSelectProduct(lastPickedProduct);
                const minPrice = Number(lastPickedProduct.minSellingPrice) || 0;
                return (
                  <div className="pos-dropdown-picked-bar" role="status">
                    <div className="pos-dropdown-picked-bar__info">
                      <span className="pos-dropdown-picked-bar__badge">Added to Cart</span>
                      <strong>{getDisplayDrugLabel(lastPickedProduct)}</strong>
                      <span className="muted">
                        {pickedEntry ? `Qty: ${pickedEntry.quantity}` : "Removed from cart"} •{" "}
                        {isFixedPriceMode
                          ? `${formatCurrency(minPrice)} fixed`
                          : minPrice > 0
                            ? `Min ${formatCurrency(minPrice)}`
                            : "Manual price"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="pos-row-add-btn is-added"
                      disabled={!canAddMore}
                      onClick={() => addToCart(lastPickedProduct)}
                    >
                      {canAddMore ? "+ Add 1 More" : "Max Stock"}
                    </button>
                  </div>
                );
              })()}

              <p className="pos-dropdown-hint muted">
                Tip: Click or press <kbd>Down</kbd>/<kbd>Up</kbd> and <kbd>Enter</kbd> to add medicines quickly without scrolling through the catalog.
              </p>
            </div>
          ) : (
            /* OPTION A — COMPACT SINGLE-LINE POS DRUG LIST (UNCHANGED DEFAULT) */
            filteredCatalog.length === 0 ? (
              <div className="pos-empty-catalog">
                <p style={{ margin: 0, fontWeight: 700 }}>
                  {stockedProducts.length === 0
                    ? "No stocked medicines are available for dispensing right now."
                    : "No available stocked drugs match this filter."}
                </p>
                {outOfStockSearchMatches > 0 && (
                  <p className="muted" style={{ margin: "0.35rem 0 0", fontSize: "0.84rem" }}>
                    {expiredBlockedSearchMatches > 0
                      ? `${expiredBlockedSearchMatches} matching drug(s) currently have expired stock blocked from POS checkout.`
                      : `${outOfStockSearchMatches} matching item(s) currently have 0 sellable stock in Drug Stock Management.`}
                  </p>
                )}
              </div>
            ) : (
              <div className="pos-drug-list" role="region" aria-label="POS Drug Selection List">
                <div className="pos-drug-list__head" aria-hidden="true">
                  <span>Drug Name</span>
                  <span className="pos-col-num">Stock</span>
                  <span className="pos-col-num">Price</span>
                  <span className="pos-col-act">Action</span>
                </div>

                <div className="pos-drug-list__body">
                  {filteredCatalog.map((product) => {
                    const cartEntry = getCartEntry(product._id);
                    const minPrice = Number(product.minSellingPrice) || 0;
                    const missingFixedPrice = isFixedPriceMode && minPrice <= 0;
                    const sellableQty = getSellableQty(product);
                    const isLow = sellableQty <= (product.lowStockThreshold || 5);
                    const atMaxCart = cartEntry && cartEntry.quantity >= sellableQty;
                    const displayDrugLabel = getDisplayDrugLabel(product);

                    return (
                      <div
                        key={product._id}
                        className={`pos-drug-row ${cartEntry ? "is-in-cart" : ""}`}
                      >
                        <div className="pos-drug-row__name" title={displayDrugLabel}>
                          <span className="pos-drug-row__title">{displayDrugLabel}</span>
                          <span className="pos-drug-row__mobile-meta">
                            <span className={`pos-row-stock-text ${isLow ? "is-low" : "is-ok"}`}>
                              {sellableQty} left
                            </span>
                            {product.dosageForm ? ` • ${product.dosageForm}` : ""}
                            {product.batchSummary?.earliestExpiryDate ? ` • Exp ${product.batchSummary.earliestExpiryDate}` : ""}
                          </span>
                        </div>

                        <div className={`pos-drug-row__stock pos-col-num ${isLow ? "is-low" : "is-ok"}`}>
                          {sellableQty}
                        </div>

                        <div className="pos-drug-row__price pos-col-num">
                          {isFixedPriceMode ? (
                            missingFixedPrice ? (
                              <span className="pos-row-missing">No Price</span>
                            ) : (
                              <span>{formatCurrency(minPrice)}</span>
                            )
                          ) : (
                            <span>{minPrice > 0 ? `Min ${formatCurrency(minPrice)}` : "Manual"}</span>
                          )}
                        </div>

                        <div className="pos-drug-row__act pos-col-act">
                          <button
                            type="button"
                            className={`pos-row-add-btn ${cartEntry ? "is-added" : ""}`}
                            disabled={missingFixedPrice || atMaxCart}
                            onClick={() => addToCart(product)}
                          >
                            {missingFixedPrice
                              ? "Locked"
                              : atMaxCart
                                ? `Max (${cartEntry.quantity})`
                                : cartEntry
                                  ? `+ Add (${cartEntry.quantity})`
                                  : "+ Add"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          )}
        </GlassPanel>

        {/* MOBILE BACKDROP FOR SLIDE-UP CART DRAWER */}
        {mobileCartOpen && (
          <div
            className="pos-cart-backdrop"
            onClick={() => setMobileCartOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* RIGHT (DESKTOP) / BOTTOM-SHEET DRAWER (MOBILE): ACTIVE POS CART */}
        <GlassPanel
          tier="moderate"
          className={`pos-cart-pane ${mobileCartOpen ? "is-mobile-open" : ""}`}
        >
          <div className="pos-cart-header">
            <div>
              <span className="pharmacy-page-header__eyebrow" style={{ display: "block" }}>
                DISPENSING REGISTER
              </span>
              <h3 style={{ margin: "0.15rem 0 0", fontSize: "1.08rem", fontWeight: 800 }}>
                POS Cart ({cartSummary.totalUnits} items)
              </h3>
            </div>
            <div className="row" style={{ gap: "0.4rem", alignItems: "center" }}>
              {cart.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: "0.35rem 0.65rem", fontSize: "0.75rem" }}
                  onClick={() => setCart([])}
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary pos-cart-close-mobile"
                onClick={() => setMobileCartOpen(false)}
                aria-label="Close Cart Drawer"
              >
                ✕
              </button>
            </div>
          </div>

          <form onSubmit={onCheckoutCart} noValidate className="pos-cart-form">
            {cart.length === 0 ? (
              <div className="pos-cart-empty">
                <SalesItemsIcon />
                <p style={{ margin: "0.45rem 0 0", fontWeight: 700 }}>Cart is empty</p>
                <span className="muted" style={{ fontSize: "0.82rem" }}>
                  Tap &ldquo;+ Add to Cart&rdquo; on any drug card to begin checkout.
                </span>
              </div>
            ) : (
              <div className="pos-cart-items">
                {cart.map((item) => {
                  const p = item.product;
                  const minPrice = Number(p.minSellingPrice) || 0;
                  const unitPrice = isFixedPriceMode ? minPrice : (Number(item.manualPrice) || 0);
                  const lineTotal = Number((unitPrice * item.quantity).toFixed(2));
                  const belowMin =
                    !isFixedPriceMode &&
                    String(item.manualPrice).trim() !== "" &&
                    minPrice > 0 &&
                    Number(item.manualPrice) < minPrice;

                  return (
                    <div key={p._id} className="pos-cart-item">
                      <div className="pos-cart-item__top">
                        <div>
                          <strong className="pos-cart-item__name">{p.name}</strong>
                          <span className="muted" style={{ fontSize: "0.74rem", display: "block" }}>
                            {[p.strength, p.dosageForm].filter(Boolean).join(" • ") || p.category} • Valid Stock: {getSellableQty(p)}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="pos-cart-remove"
                          onClick={() => removeFromCart(p._id)}
                          aria-label={`Remove ${p.name}`}
                          title="Remove item"
                        >
                          ✕
                        </button>
                      </div>

                      <div className="pos-cart-item__controls">
                        {/* Touch-friendly +/- stepper */}
                        <div className="pos-qty-stepper">
                          <button
                            type="button"
                            className="pos-qty-btn"
                            disabled={item.quantity <= 1}
                            onClick={() => updateCartQuantity(p._id, item.quantity - 1)}
                            aria-label={`Decrease quantity for ${p.name}`}
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={getSellableQty(p)}
                            className="pos-qty-input"
                            value={item.quantity}
                            onChange={(e) => updateCartQuantity(p._id, e.target.value)}
                            aria-label={`Quantity for ${p.name}`}
                          />
                          <button
                            type="button"
                            className="pos-qty-btn"
                            disabled={item.quantity >= getSellableQty(p)}
                            onClick={() => updateCartQuantity(p._id, item.quantity + 1)}
                            aria-label={`Increase quantity for ${p.name}`}
                          >
                            +
                          </button>
                        </div>

                        {/* Unit Selling Price (Manual Editable OR Admin-Locked Fixed) */}
                        <div className="pos-cart-price-col">
                          {isFixedPriceMode ? (
                            <div className="pos-cart-fixed-box" title="Predefined Admin fixed selling price (locked)">
                              <span className="pos-fixed-lock-pill">🔒 Locked</span>
                              <strong>{formatCurrency(minPrice)}</strong>
                            </div>
                          ) : (
                            <div className="pos-cart-manual-wrap">
                              <input
                                type="number"
                                step="0.01"
                                inputMode="decimal"
                                min={minPrice > 0 ? minPrice : 0.01}
                                placeholder={minPrice > 0 ? `Min ${minPrice}` : "Price (Br)"}
                                value={item.manualPrice}
                                onChange={(e) => updateCartManualPrice(p._id, e.target.value)}
                                className={`pos-cart-price-input ${belowMin ? "is-invalid" : ""}`}
                                aria-label={`Selling price for ${p.name}`}
                                required
                              />
                              {minPrice > 0 && (
                                <span className="muted" style={{ fontSize: "0.7rem" }}>
                                  Min: {formatCurrency(minPrice)}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Line Total */}
                        <div className="pos-cart-line-total">
                          <span className="muted" style={{ fontSize: "0.68rem", display: "block" }}>Line</span>
                          <strong>{formatCurrency(lineTotal)}</strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* VAT & TOTALS */}
            <div className="pos-cart-footer">
              <div className="pos-cart-vat-row">
                <label htmlFor="pos-vat-select" style={{ fontSize: "0.82rem", fontWeight: 700 }}>
                  {t("sales.vatOption") || "VAT Option"}
                </label>
                <select
                  id="pos-vat-select"
                  value={vatOption}
                  onChange={(e) => setVatOption(e.target.value)}
                  style={{ minWidth: "145px", fontWeight: 600 }}
                >
                  <option value="without">{t("sales.withoutVat")}</option>
                  <option value="with">{t("sales.withVat")} (15%)</option>
                </select>
              </div>

              <div className="pos-cart-totals">
                <div className="pos-cart-total-row">
                  <span>Subtotal</span>
                  <strong>{formatCurrency(cartSummary.subtotal)}</strong>
                </div>
                {vatOption === "with" && (
                  <div className="pos-cart-total-row">
                    <span>{t("sales.vatAmountLabel") || "VAT (15%)"}</span>
                    <strong style={{ color: "#FF8C24" }}>{formatCurrency(cartSummary.vatAmount)}</strong>
                  </div>
                )}
                <div className="pos-cart-total-row pos-cart-total-row--grand">
                  <span>Final Total</span>
                  <strong>{formatCurrency(cartSummary.grandTotal)}</strong>
                </div>
              </div>

              <button
                type="submit"
                className="btn pos-checkout-btn pos-checkout-submit-full"
                disabled={checkingOut || cart.length === 0}
              >
                {checkingOut ? "Processing Sale..." : `${t("sales.completeSale") || "Complete Sale"} (${formatCurrency(cartSummary.grandTotal)})`}
              </button>
            </div>
          </form>
        </GlassPanel>
      </div>

      {/* MOBILE STICKY BOTTOM CHECKOUT DOCK (One-Handed Thumb Access) */}
      <div className="pos-mobile-dock">
        <div className="pos-mobile-dock__info">
          <span className="pos-mobile-dock__count">
            {cartSummary.totalUnits} {cartSummary.totalUnits === 1 ? "item" : "items"} in cart
          </span>
          <strong className="pos-mobile-dock__total">
            {formatCurrency(cartSummary.grandTotal)}
          </strong>
        </div>
        <button
          type="button"
          className="btn pos-checkout-btn"
          onClick={() => setMobileCartOpen(true)}
        >
          {cart.length > 0 ? `Cart & Checkout (${cart.length}) ↑` : "Open POS Cart ↑"}
        </button>
      </div>

      {/* =========================================================
          EXISTING SALES ANALYTICS, EXPORT TOOLBAR & TRANSACTION HISTORY
          ========================================================= */}
      <div ref={transactionsSectionRef} id="sales-transactions-section" />

      {drillDownKpi && (
        <DrillDownBanner
          kpiKey={drillDownKpi}
          appliedFilterText={formatAppliedPeriodLabel({ dateFilter, startDate, endDate, fallback: "All Time (Active Sales)" })}
          recordCount={filteredSales.length}
          summaryValue={formatCurrency(summary.totalSalesAmount)}
          onBack={() => navigate("/")}
          onClear={() => {
            const bounds = calculatePeriodDates("today");
            setPeriodFilter("today");
            setDateFilter(bounds.date);
            setStartDate("");
            setEndDate("");
            setVatFilter("without");
            setActiveOnlyFilter(false);
            setSearch("");
            setSearchParams({});
          }}
        />
      )}

      <GlassPanel tier="minimal" className="csv-export-bar mef-desktop-only" style={{ flexWrap: "wrap", gap: "1rem" }}>
        <div className="csv-export-group period-filter-group">
          <label htmlFor="sales-period-select" className="period-filter-label">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>Sales Period</span>
          </label>
          <div className="period-select-wrap">
            <select
              id="sales-period-select"
              className="period-filter-select"
              value={periodFilter}
              onChange={(e) => handlePeriodChange(e.target.value)}
              aria-label="Sales Period"
            >
              {SALES_PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {isSalesman && opt.value === ""
                    ? `All Permitted (Last ${salesmanVisibilityDays} Days)`
                    : opt.label}
                </option>
              ))}
              {periodFilter === "custom" && <option value="custom">Custom Date Range</option>}
            </select>
          </div>
          {isSalesman && (
            <span className="muted" style={{ fontSize: "0.74rem", display: "block", marginTop: "0.2rem" }}>
              Permitted window: Last {salesmanVisibilityDays} days ({minAllowedDate} to {maxAllowedDate})
            </span>
          )}
        </div>

        <div className="csv-export-group">
          <label>{t("dashboard.singleDate") || "Single Date"}</label>
          <input
            type="date"
            value={dateFilter}
            min={isSalesman ? minAllowedDate : undefined}
            max={isSalesman ? maxAllowedDate : undefined}
            onChange={(e) => {
              const clamped = clampSalesmanDate(e.target.value);
              setDateFilter(clamped);
              setStartDate("");
              setEndDate("");
              setPeriodFilter(clamped ? "custom" : "");
            }}
          />
        </div>
        <div className="csv-export-group">
          <label>{t("sales.startDate")}</label>
          <input
            type="date"
            value={startDate}
            min={isSalesman ? minAllowedDate : undefined}
            max={isSalesman ? maxAllowedDate : undefined}
            onChange={(e) => {
              const clamped = clampSalesmanDate(e.target.value);
              setStartDate(clamped);
              setDateFilter("");
              setPeriodFilter(clamped ? "custom" : "");
            }}
          />
        </div>
        <div className="csv-export-group">
          <label>{t("sales.endDate")}</label>
          <input
            type="date"
            value={endDate}
            min={isSalesman ? minAllowedDate : undefined}
            max={isSalesman ? maxAllowedDate : undefined}
            onChange={(e) => {
              const clamped = clampSalesmanDate(e.target.value);
              setEndDate(clamped);
              setDateFilter("");
              setPeriodFilter(clamped ? "custom" : "");
            }}
          />
        </div>
        <div className="csv-export-group">
          <label>{t("sales.vatFilter") || "VAT Filter"}</label>
          <select
            value={vatFilter}
            onChange={(e) => setVatFilter(e.target.value)}
            style={{ padding: "0.4rem", borderRadius: "8px", border: "1px solid var(--input-border)", minWidth: "min(120px, 100%)", width: "100%", background: "var(--input-bg)", color: "var(--input-text)" }}
          >
            <option value="without">{t("sales.withoutVat")}</option>
            <option value="with">{t("sales.withVat")}</option>
            <option value="all">{t("sales.all")}</option>
          </select>
        </div>
        <div className="csv-export-group" style={{ alignSelf: "flex-end" }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: "0.5rem 1rem", fontSize: "0.85rem", borderRadius: "8px", border: "none", cursor: "pointer" }}
            onClick={() => {
              const bounds = calculatePeriodDates("today");
              setPeriodFilter("today");
              setDateFilter(bounds.date);
              setStartDate("");
              setEndDate("");
              setVatFilter("without");
            }}
          >
            {t("dashboard.resetFilter") || "Reset"}
          </button>
        </div>
        <div className="row" style={{ gap: "0.5rem", marginLeft: "auto" }}>
          <button type="button" className="csv-export-btn" onClick={() => onExport("csv")}>
            <DownloadIcon />
            {t("sales.exportCsv")}
          </button>
          <button type="button" className="csv-export-btn" style={{ background: "var(--danger)" }} onClick={() => onExport("pdf")}>
            <DownloadIcon />
            {t("dashboard.exportPdf") || "Export PDF"}
          </button>
        </div>
      </GlassPanel>

      {/* Mobile Expandable Sales Filters & Actions (<= 768px only) */}
      <MobileExpandableFilters
        title="Sales Filters & Actions"
        panelId="sales-mobile-filters-panel"
        activeBadge={
          periodFilter !== "today" || vatFilter !== "without" || startDate || endDate
            ? activePeriodLabel || "Filtered"
            : ""
        }
      >
        <div className="mef-field-group">
          <label htmlFor="sales-mobile-period-select" className="mef-label">
            Sales Period
          </label>
          <select
            id="sales-mobile-period-select"
            className="mef-select"
            value={periodFilter}
            onChange={(e) => handlePeriodChange(e.target.value)}
          >
            {SALES_PERIOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {isSalesman && opt.value === ""
                  ? `All Permitted (Last ${salesmanVisibilityDays} Days)`
                  : opt.label}
              </option>
            ))}
            {periodFilter === "custom" && <option value="custom">Custom Date Range</option>}
          </select>
        </div>

        <div className="mef-field-group">
          <label className="mef-label">
            {t("dashboard.singleDate") || "Single Date"}
          </label>
          <input
            type="date"
            className="mef-input"
            value={dateFilter}
            min={isSalesman ? minAllowedDate : undefined}
            max={isSalesman ? maxAllowedDate : undefined}
            onChange={(e) => {
              const clamped = clampSalesmanDate(e.target.value);
              setDateFilter(clamped);
              setStartDate("");
              setEndDate("");
              setPeriodFilter(clamped ? "custom" : "");
            }}
          />
        </div>

        <div className="mef-range-grid">
          <label className="mef-field-group">
            <span className="mef-label">{t("sales.startDate") || "Start Date"}</span>
            <input
              type="date"
              className="mef-input"
              value={startDate}
              min={isSalesman ? minAllowedDate : undefined}
              max={isSalesman ? maxAllowedDate : undefined}
              onChange={(e) => {
                const clamped = clampSalesmanDate(e.target.value);
                setStartDate(clamped);
                setDateFilter("");
                setPeriodFilter(clamped ? "custom" : "");
              }}
            />
          </label>
          <label className="mef-field-group">
            <span className="mef-label">{t("sales.endDate") || "End Date"}</span>
            <input
              type="date"
              className="mef-input"
              value={endDate}
              min={isSalesman ? minAllowedDate : undefined}
              max={isSalesman ? maxAllowedDate : undefined}
              onChange={(e) => {
                const clamped = clampSalesmanDate(e.target.value);
                setEndDate(clamped);
                setDateFilter("");
                setPeriodFilter(clamped ? "custom" : "");
              }}
            />
          </label>
        </div>

        <div className="mef-field-group">
          <label htmlFor="sales-mobile-vat-select" className="mef-label">
            {t("sales.vatFilter") || "VAT Filter"}
          </label>
          <select
            id="sales-mobile-vat-select"
            className="mef-select"
            value={vatFilter}
            onChange={(e) => setVatFilter(e.target.value)}
          >
            <option value="without">{t("sales.withoutVat")}</option>
            <option value="with">{t("sales.withVat")}</option>
            <option value="all">{t("sales.all")}</option>
          </select>
        </div>

        <div className="mef-actions-grid">
          <button
            type="button"
            className="btn btn-reset"
            onClick={() => {
              const bounds = calculatePeriodDates("today");
              setPeriodFilter("today");
              setDateFilter(bounds.date);
              setStartDate("");
              setEndDate("");
              setVatFilter("without");
            }}
          >
            {t("dashboard.resetFilter") || "Reset"}
          </button>
          <button type="button" className="btn btn-csv" onClick={() => onExport("csv")}>
            {t("sales.exportCsv")}
          </button>
        </div>

        <button type="button" className="btn btn-pdf mef-full-btn" onClick={() => onExport("pdf")}>
          {t("dashboard.exportPdf") || "Export PDF"}
        </button>
      </MobileExpandableFilters>

      {/* Summary KPI Cards */}
      <div className="sales-kpi-grid">
        <StatCard
          variant="feature"
          title={periodSalesCardMeta.title}
          value={formatCurrency(periodSalesCardMeta.value)}
          subtitle={periodSalesCardMeta.sub}
          badge={periodSalesCardMeta.badge}
          sparkline={last7DaysSparkline}
          icon={<SalesFeatureIcon />}
          color={periodSalesCardMeta.value < 0 ? "red" : periodSalesCardMeta.value === 0 ? "zero" : "emerald"}
        />

        <StatCard
          variant="kpi"
          title={periodFilter ? `${activePeriodLabel} Revenue` : t("sales.totalSalesAmount")}
          value={formatCurrency(summary.totalSalesAmount)}
          subtitle={`${summary.totalTransactions} ${t("dashboard.transactions")}`}
          trend={summary.totalTransactions > 0 ? { label: `Avg ${formatCurrency(avgBasketValue)}`, direction: "neutral", title: "Average transaction value" } : null}
          icon={<SalesRevenueIcon />}
          color="blue"
        />

        <StatCard
          variant="floating"
          title={periodFilter ? `Items Sold (${activePeriodLabel})` : t("sales.totalItemsSold")}
          value={summary.totalItemsSold || 0}
          subtitle={`${avgItemsPerTx} items/order across ${summary.totalTransactions} orders`}
          icon={<SalesItemsIcon />}
          color="amber"
        />

        <StatCard
          variant="analytical"
          title={t("dashboard.availableInventoryUnits") || "Available Inventory"}
          value={inventoryStats.totalUnits}
          subtitle={`${inventoryStats.inStockCount} of ${inventoryStats.totalProducts} drugs ready`}
          progress={{ percent: inventoryStats.healthyPct, label: "Healthy Stock", sublabel: `${inventoryStats.healthyPct}%` }}
          icon={<InventoryBoxIcon />}
          color="teal"
          actionLabel="Drug Stock →"
          onClick={() => navigate("/products")}
        />
      </div>

      {/* Sales History Search & Table */}
      <div className="sales-search-wrap">
        <SearchIcon />
        <input
          className="sales-search-input"
          placeholder={t("sales.searchPlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <GlassPanel tier="minimal">
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>{t("sales.date")}</th>
                <th>{t("sales.product")}</th>
                <th>{t("sales.qty")}</th>
                <th>{t("sales.unitPrice")}</th>
                <th>{t("sales.vatType")}</th>
                <th>{t("sales.vatAmountLabel")}</th>
                <th>{t("sales.total")}</th>
                <th>{t("sales.salesman")}</th>
                <th style={{ textAlign: "right" }}>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={9} className="no-results">{t("sales.noResults")}</td>
                </tr>
              ) : (
                filteredSales.slice((txPage - 1) * txPageSize, txPage * txPageSize).map((sale) => {
                  const isHighlighted = highlightId && (
                    String(sale._id).toLowerCase() === String(highlightId).toLowerCase() ||
                    String(sale._id).toLowerCase().includes(String(highlightId).toLowerCase())
                  );
                  return (
                    <tr
                      key={sale._id}
                      style={isHighlighted ? { background: "rgba(16, 185, 129, 0.18)", outline: "2px solid #10b981", transition: "all 0.3s ease" } : undefined}
                    >
                      <td>{new Date(sale.createdAt).toLocaleString(language === "am" ? "am-ET" : "en-US")}</td>
                      <td>{sale.product_name}</td>
                      <td>{sale.quantity}</td>
                      <td>{formatCurrency(sale.unit_price)}</td>
                      <td>
                        <span style={{
                          display: "inline-block", padding: "0.15rem 0.45rem", borderRadius: "6px", fontSize: "0.72rem", fontWeight: 700,
                          background: sale.vatApplied ? "var(--status-warn-bg)" : "var(--subtle-surface)",
                          color: sale.vatApplied ? "var(--text-warning)" : "var(--text-muted)",
                          textTransform: "uppercase"
                        }}>
                          {sale.vatApplied ? t("sales.withVat") : t("sales.withoutVat")}
                        </span>
                      </td>
                      <td style={{ fontWeight: sale.vatApplied ? 700 : 400 }}>
                        {sale.vatApplied ? formatCurrency(sale.vat_amount || 0) : "—"}
                      </td>
                      <td style={{ fontWeight: 600 }}>{formatCurrency(sale.total_price)}</td>
                      <td>{sale.salesman_id?.name || t("common.na")}</td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          className="receipt-row-btn"
                          onClick={() => setActiveReceipt(sale)}
                          title="View & Print Receipt"
                        >
                          Receipt
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredSales.length > txPageSize && (
          <div className="dsm-pagination-bar">
            <span className="dsm-pagination-info">
              Showing {(txPage - 1) * txPageSize + 1}–{Math.min(txPage * txPageSize, filteredSales.length)} of {filteredSales.length} transactions
            </span>
            <div className="dsm-pagination-controls">
              <button
                type="button"
                className="btn btn-secondary dsm-page-btn"
                disabled={txPage <= 1}
                onClick={() => setTxPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </button>
              <span className="dsm-page-indicator">
                Page {txPage} / {Math.ceil(filteredSales.length / txPageSize)}
              </span>
              <button
                type="button"
                className="btn btn-secondary dsm-page-btn"
                disabled={txPage >= Math.ceil(filteredSales.length / txPageSize)}
                onClick={() => setTxPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </GlassPanel>

      <ReceiptModal sale={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
};
