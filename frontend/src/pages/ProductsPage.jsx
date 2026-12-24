import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../hooks/useSocket";
import { formatCurrency } from "../utils/currency";
import { useI18n } from "../context/I18nContext";
import { useSellingMode } from "../context/SellingModeContext";
import { Modal } from "../components/Modal";
import { PageLoader } from "../components/PageLoader";
import { StatCard } from "../components/StatCard";
import { HanaLogo } from "../components/HanaLogo";
import { GlassPanel } from "../components/GlassPanel";
import { MobileExpandableFilters } from "../components/MobileExpandableFilters";
import { DrillDownBanner } from "../components/DrillDownBanner";
import { isAdminOrDev } from "../utils/roles";
import {
  CATEGORY_COLOR_OPTIONS,
  CATEGORY_ICON_OPTIONS,
  CategoryIcon,
  DOSAGE_FORM_OPTIONS,
  DRUG_UNIT_OPTIONS
} from "../components/PharmacyCategoryIcons";

const defaultDrugForm = {
  name: "",
  genericName: "",
  brandName: "",
  strength: "",
  dosageForm: "",
  unit: "",
  description: "",
  purchasedPrice: "",
  minSellingPrice: "",
  quantity: "",
  category: "",
  lowStockThreshold: 5,
  batchNumber: "",
  expiryDate: "",
  manufacturingDate: "",
  supplier: ""
};

const defaultBatchForm = {
  productId: "",
  batchNumber: "",
  quantity: "",
  purchasePrice: "",
  sellingPrice: "",
  manufacturingDate: "",
  expiryDate: "",
  supplier: "",
  notes: ""
};

function getExpiryBadgeMeta(expiryStatus) {
  switch (expiryStatus) {
    case "expired":
      return { label: "Expired", tone: "danger" };
    case "expiring_soon":
      return { label: "Expiring Soon", tone: "warning" };
    case "depleted":
      return { label: "Depleted", tone: "muted" };
    default:
      return { label: "Active", tone: "healthy" };
  }
}

const defaultCategoryForm = {
  name: "",
  description: "",
  icon: "pill",
  color: "#168BFF"
};

function getStockStatus(product) {
  const qty = Number(product.quantity) || 0;
  const threshold = Number(product.lowStockThreshold) || 5;
  if (qty <= 0) {
    return { key: "out_of_stock", label: "Out of Stock", tone: "danger" };
  }
  if (qty <= 1) {
    return { key: "critical", label: "Critical Stock", tone: "danger" };
  }
  if (qty < threshold) {
    return { key: "low_stock", label: "Low Stock", tone: "warning" };
  }
  return { key: "in_stock", label: "In Stock", tone: "healthy" };
}

const StockBar = ({ product }) => {
  const current = Number(product.quantity) || 0;
  const effectiveInitial = product.initialStock || current || 1;
  const pct = current <= 0 ? 0 : Math.min(100, Math.round((current / effectiveInitial) * 100));
  const status = getStockStatus(product);

  const barClass =
    status.tone === "danger"
      ? "stock-bar-fill stock-bar-fill--danger"
      : status.tone === "warning"
        ? "stock-bar-fill stock-bar-fill--warning"
        : "stock-bar-fill stock-bar-fill--healthy";

  const statusClass =
    status.tone === "danger"
      ? "stock-status stock-status--danger"
      : status.tone === "warning"
        ? "stock-status stock-status--warning"
        : "stock-status stock-status--healthy";

  return (
    <div className="stock-display" style={{ display: "flex", flexDirection: "column", gap: "0.25rem", minWidth: "125px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.78rem", fontWeight: 700 }}>
        <span className="stock-fraction" style={{ color: "var(--text)" }}>
          {current} {product.unit || "units"}
        </span>
        <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
          Min: {product.lowStockThreshold || 5}
        </span>
      </div>
      <div className="stock-bar" style={{ height: "6px", background: "rgba(100, 116, 139, 0.16)", borderRadius: "4px", overflow: "hidden" }}>
        <div className={barClass} style={{ width: `${pct}%`, height: "100%", borderRadius: "4px" }} />
      </div>
      <span className={statusClass} style={{ alignSelf: "flex-start", fontSize: "0.7rem", padding: "0.14rem 0.5rem", borderRadius: "999px" }}>
        {status.label}
      </span>
    </div>
  );
};

export const ProductsPage = () => {
  const { user } = useAuth();
  const { t } = useI18n();
  const { sellingPriceMode } = useSellingMode();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const isDashboardDrillDown = searchParams.get("from") === "dashboard";
  const drillDownKpi = isDashboardDrillDown ? searchParams.get("kpi") : "";

  const [activeTab, setActiveTab] = useState("inventory"); // "inventory" | "categories"
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

  // Drug Inventory search/filter/sort/pagination
  const [search, setSearch] = useState(
    () => searchParams.get("search") || location.state?.search || location.state?.productName || location.state?.productId || ""
  );
  const [selectedCategory, setSelectedCategory] = useState(() => searchParams.get("category") || "");
  const [stockFilter, setStockFilter] = useState(() => searchParams.get("stock") || "all"); // all | in_stock | low_stock | low_all | critical | out_of_stock
  const [expiryFilter, setExpiryFilter] = useState(() => searchParams.get("expiry") || "all"); // all | expiring_soon | expired | normal | depleted
  const [sortBy, setSortBy] = useState("name_asc");
  const [pageSize, setPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);

  // Batch Management Modal state
  const [batchModalProduct, setBatchModalProduct] = useState(null);
  const [batchList, setBatchList] = useState([]);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchSearch, setBatchSearch] = useState("");
  const [batchStatusFilter, setBatchStatusFilter] = useState("all");
  const [showBatchForm, setShowBatchForm] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
  const [batchForm, setBatchForm] = useState(defaultBatchForm);
  const [batchFeedback, setBatchFeedback] = useState(null);
  const [deletingBatch, setDeletingBatch] = useState(null);
  const [expandedBatchIds, setExpandedBatchIds] = useState({});

  // Bulk selection & mobile 3-dot menu
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkCategory, setBulkCategory] = useState("");
  const [openMenuId, setOpenMenuId] = useState(null);

  // Category search/filter/sort
  const [categorySearch, setCategorySearch] = useState("");
  const [categoryStatusFilter, setCategoryStatusFilter] = useState("all"); // all | has_stock | low_stock | empty
  const [categorySort, setCategorySort] = useState("name_asc"); // name_asc | name_desc | drugs_desc | stock_desc

  // Drug CRUD & Detail/Stock Modals
  const [form, setForm] = useState(defaultDrugForm);
  const [showAddModal, setShowAddModal] = useState(false);
  const [viewingProduct, setViewingProduct] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editForm, setEditForm] = useState(defaultDrugForm);
  const [stockModalProduct, setStockModalProduct] = useState(null);
  const [stockUpdateMode, setStockUpdateMode] = useState("add"); // "add" | "set"
  const [stockAmount, setStockAmount] = useState("");
  const [deletingProduct, setDeletingProduct] = useState(null);
  const [deleteImpact, setDeleteImpact] = useState(null);

  // Category CRUD state
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [catForm, setCatForm] = useState(defaultCategoryForm);
  const [editingCat, setEditingCat] = useState(null);
  const [editCatForm, setEditCatForm] = useState(defaultCategoryForm);
  const [deletingCat, setDeletingCat] = useState(null);
  const [reassignTargetId, setReassignTargetId] = useState("");

  const [message, setMessage] = useState("");
  const [errorBanner, setErrorBanner] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const isAdmin = isAdminOrDev(user?.role);
  const canManageProducts = isAdmin;

  const openBatchesForProduct = useCallback(async (product, startWithAddForm = false) => {
    if (!product?._id) return;
    setBatchModalProduct(product);
    setBatchSearch("");
    setBatchStatusFilter("all");
    setEditingBatch(null);
    setBatchFeedback(null);
    setDeletingBatch(null);
    setShowBatchForm(startWithAddForm);
    setBatchForm({
      ...defaultBatchForm,
      productId: product._id,
      purchasePrice: product.purchasedPrice ?? "",
      sellingPrice: product.minSellingPrice ?? ""
    });
    setBatchLoading(true);
    try {
      const res = await api.get(`/batches/product/${product._id}`);
      setBatchList(res.data?.batches || []);
      if (res.data?.product) {
        setBatchModalProduct((prev) => (prev ? { ...prev, ...res.data.product } : res.data.product));
      }
    } catch (err) {
      setBatchFeedback({ type: "error", text: err.response?.data?.message || "Failed to load drug batches." });
      setBatchList([]);
    } finally {
      setBatchLoading(false);
    }
  }, []);

  // Sync incoming search query, stock/category drill-down filters, or notification state
  useEffect(() => {
    const q = searchParams.get("search") || location.state?.search || location.state?.productName || location.state?.productId;
    const stockParam = searchParams.get("stock");
    const catParam = searchParams.get("category");
    const expParam = searchParams.get("expiry");

    if (q) {
      setSearch(q);
      setSelectedCategory("");
      setActiveTab("inventory");
    } else if (searchParams.get("from") === "dashboard") {
      setSearch("");
      setSelectedCategory(catParam || "");
      setStockFilter(stockParam || "all");
      setCurrentPage(1);
      setActiveTab("inventory");
      return;
    }

    if (stockParam) {
      setStockFilter(stockParam);
      setCurrentPage(1);
      setActiveTab("inventory");
    }
    if (expParam) {
      setExpiryFilter(expParam);
      setCurrentPage(1);
      setActiveTab("inventory");
    }
    if (catParam !== null) {
      setSelectedCategory(catParam);
      setCurrentPage(1);
      setActiveTab("inventory");
    }
  }, [searchParams, location.state]);

  // Open Batch Management automatically when arriving via Dashboard Alert or Notification Center (?openBatches=<id>)
  useEffect(() => {
    const openId = searchParams.get("openBatches") || location.state?.openBatches;
    if (!openId || products.length === 0) return;
    const match = products.find((p) => String(p._id) === String(openId));
    if (match) {
      openBatchesForProduct(match, false);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("openBatches");
      setSearchParams(nextParams, { replace: true });
    }
  }, [products, searchParams, location.state, openBatchesForProduct, setSearchParams]);

  const showSuccess = (text) => {
    setErrorBanner("");
    setMessage(text);
    setTimeout(() => setMessage(""), 3500);
  };

  const fetchProducts = useCallback(async (isInitial = false) => {
    if (isInitial) {
      setInitialLoading(true);
      setLoadError("");
    }
    try {
      const res = await api.get("/products");
      setProducts(res.data || []);
    } catch (err) {
      if (isInitial) {
        setLoadError(err.response?.data?.message || "Failed to load drug stock inventory.");
      }
    } finally {
      if (isInitial) {
        setInitialLoading(false);
      }
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await api.get("/categories");
      setCategories(res.data || []);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchProducts(true);
    fetchCategories();
  }, [fetchProducts, fetchCategories]);

  useSocket("stock:update", () => {
    fetchProducts(false);
    fetchCategories();
  });

  // Lookup map: category name -> category object (icon & color)
  const categoryMetaMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[c.name] = c;
    });
    return map;
  }, [categories]);

  // Aggregate per-category statistics from real products array
  const categoryStatsMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[c.name] = { drugCount: 0, totalStock: 0, lowStockCount: 0, outOfStockCount: 0 };
    });
    products.forEach((p) => {
      const cat = p.category || "Uncategorized";
      if (!map[cat]) {
        map[cat] = { drugCount: 0, totalStock: 0, lowStockCount: 0, outOfStockCount: 0 };
      }
      const qty = Number(p.quantity) || 0;
      const threshold = Number(p.lowStockThreshold) || 5;
      map[cat].drugCount += 1;
      map[cat].totalStock += qty;
      if (qty === 0) {
        map[cat].outOfStockCount += 1;
      } else if (qty < threshold) {
        map[cat].lowStockCount += 1;
      }
    });
    return map;
  }, [categories, products]);

  // Inventory KPIs computed strictly from real DB records
  const inventoryKpis = useMemo(() => {
    const totalRegistered = products.length;
    let totalUnits = 0;
    let lowStockDrugs = 0;
    let outOfStockDrugs = 0;
    let totalPurchaseVal = 0;
    let totalSellingVal = 0;

    products.forEach((p) => {
      const qty = Number(p.quantity) || 0;
      const threshold = Number(p.lowStockThreshold) || 5;
      totalUnits += qty;
      totalPurchaseVal += (Number(p.purchasedPrice) || 0) * qty;
      totalSellingVal += (Number(p.minSellingPrice) || 0) * qty;
      if (qty <= 0) outOfStockDrugs += 1;
      else if (qty < threshold) lowStockDrugs += 1;
    });

    return {
      totalRegistered,
      totalUnits,
      lowStockDrugs,
      outOfStockDrugs,
      totalPurchaseVal,
      totalSellingVal
    };
  }, [products]);

  // Category Dashboard KPIs
  const categoryKpis = useMemo(() => {
    const totalCategories = categories.length;
    let withStock = 0;
    let withLowStock = 0;
    categories.forEach((c) => {
      const stats = categoryStatsMap[c.name];
      if (stats && stats.totalStock > 0) withStock += 1;
      if (stats && stats.lowStockCount > 0) withLowStock += 1;
    });
    return { totalCategories, withStock, withLowStock };
  }, [categories, categoryStatsMap]);

  // Filtered + Sorted Drug List
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory && p.category !== selectedCategory) return false;

      if (q) {
        const hay = `${p.name || ""} ${p.genericName || ""} ${p.brandName || ""} ${p.strength || ""} ${p.dosageForm || ""} ${p.category || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      const status = getStockStatus(p);
      if (stockFilter === "in_stock" && status.key !== "in_stock") return false;
      if (stockFilter === "low_stock" && status.key !== "low_stock" && status.key !== "critical") return false;
      if (stockFilter === "low_all" && (Number(p.quantity) || 0) >= (Number(p.lowStockThreshold) || 5)) return false;
      if (stockFilter === "critical" && (Number(p.quantity) || 0) > 1) return false;
      if (stockFilter === "out_of_stock" && status.key !== "out_of_stock") return false;

      if (expiryFilter !== "all") {
        const expSt = p.batchSummary?.expiryStatus || "normal";
        if (expiryFilter === "expired" && !(p.batchSummary?.expiredBatchCount > 0 || expSt === "expired")) return false;
        if (expiryFilter === "expiring_soon" && expSt !== "expiring_soon") return false;
        if (expiryFilter === "normal" && expSt !== "normal") return false;
        if (expiryFilter === "depleted" && expSt !== "depleted") return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "name_desc":
          return (b.name || "").localeCompare(a.name || "");
        case "category":
          return (a.category || "").localeCompare(b.category || "") || (a.name || "").localeCompare(b.name || "");
        case "stock_asc":
          return (Number(a.quantity) || 0) - (Number(b.quantity) || 0);
        case "stock_desc":
          return (Number(b.quantity) || 0) - (Number(a.quantity) || 0);
        case "price_asc":
          return (Number(a.minSellingPrice) || 0) - (Number(b.minSellingPrice) || 0);
        case "price_desc":
          return (Number(b.minSellingPrice) || 0) - (Number(a.minSellingPrice) || 0);
        case "expiry_asc": {
          const da = a.batchSummary?.earliestExpiryDate || "9999-12-31";
          const db = b.batchSummary?.earliestExpiryDate || "9999-12-31";
          return da.localeCompare(db) || (a.name || "").localeCompare(b.name || "");
        }
        case "name_asc":
        default:
          return (a.name || "").localeCompare(b.name || "");
      }
    });
  }, [products, selectedCategory, search, stockFilter, expiryFilter, sortBy]);

  // Reset pagination to page 1 when search, filters, sort, or page size change
  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds([]);
    setOpenMenuId(null);
  }, [search, selectedCategory, stockFilter, expiryFilter, sortBy, pageSize]);

  // Close mobile three-dot menu on outside click
  useEffect(() => {
    if (!openMenuId) return undefined;
    const closeMenu = () => setOpenMenuId(null);
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, [openMenuId]);

  const totalMatching = filteredProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalMatching / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedProducts = useMemo(() => {
    const startIdx = (safePage - 1) * pageSize;
    return filteredProducts.slice(startIdx, startIdx + pageSize);
  }, [filteredProducts, safePage, pageSize]);

  const pageStartDisplay = totalMatching === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const pageEndDisplay = Math.min(safePage * pageSize, totalMatching);

  const pageIds = useMemo(() => paginatedProducts.map((p) => p._id), [paginatedProducts]);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllOnPage = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const onBulkAssignCategory = async () => {
    if (!isAdmin || selectedIds.length === 0 || !bulkCategory) return;
    setActionLoading(true);
    try {
      await Promise.all(
        selectedIds.map((id) => api.put(`/products/${id}`, { category: bulkCategory }))
      );
      showSuccess(`Updated category to "${bulkCategory}" for ${selectedIds.length} selected drug(s).`);
      setSelectedIds([]);
      setBulkCategory("");
      fetchProducts(false);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update category for selected drugs.");
    } finally {
      setActionLoading(false);
    }
  };

  const openStockModal = (product) => {
    if (!isAdmin) return;
    setStockModalProduct(product);
    setStockUpdateMode("add");
    setStockAmount("");
  };

  const handleSaveBatch = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    setBatchFeedback(null);

    const targetProductId = editingBatch ? batchModalProduct?._id : batchForm.productId;
    if (!targetProductId) {
      setBatchFeedback({ type: "error", text: "Please select a drug." });
      return;
    }
    if (!batchForm.batchNumber.trim()) {
      setBatchFeedback({ type: "error", text: "Batch number is required." });
      return;
    }
    if (!batchForm.expiryDate) {
      setBatchFeedback({ type: "error", text: "Expiry date is required." });
      return;
    }
    const qtyVal = Number(batchForm.quantity);
    if (!Number.isFinite(qtyVal) || (!editingBatch && qtyVal < 1) || qtyVal < 0) {
      setBatchFeedback({
        type: "error",
        text: editingBatch ? "Remaining quantity must be >= 0." : "Batch quantity must be at least 1."
      });
      return;
    }

    setActionLoading(true);
    try {
      const payload = {
        productId: targetProductId,
        batchNumber: batchForm.batchNumber.trim(),
        quantity: Math.floor(qtyVal),
        remainingQuantity: Math.floor(qtyVal),
        purchasePrice: batchForm.purchasePrice === "" ? undefined : Number(batchForm.purchasePrice),
        sellingPrice: batchForm.sellingPrice === "" ? undefined : Number(batchForm.sellingPrice),
        manufacturingDate: batchForm.manufacturingDate || undefined,
        expiryDate: batchForm.expiryDate,
        supplier: batchForm.supplier.trim(),
        notes: batchForm.notes.trim()
      };

      if (editingBatch) {
        const res = await api.put(`/batches/${editingBatch._id}`, payload);
        setBatchFeedback({ type: "success", text: res.data?.message || "Batch updated." });
      } else {
        const res = await api.post("/batches", payload);
        setBatchFeedback({ type: "success", text: res.data?.message || "Batch added." });
      }

      await fetchProducts(false);
      const targetProdObj = products.find((p) => p._id === targetProductId) || batchModalProduct;
      if (targetProdObj) {
        const batchRes = await api.get(`/batches/product/${targetProductId}`);
        setBatchList(batchRes.data?.batches || []);
        setBatchModalProduct(batchRes.data?.product || targetProdObj);
      }
      setEditingBatch(null);
      setShowBatchForm(false);
    } catch (err) {
      setBatchFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to save batch."
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteBatch = async (batch) => {
    if (!isAdmin || !batch?._id) return;
    setActionLoading(true);
    setBatchFeedback(null);
    try {
      await api.delete(`/batches/${batch._id}`);
      setDeletingBatch(null);
      setBatchFeedback({ type: "success", text: `Batch ${batch.batchNumber} removed.` });
      await fetchProducts(false);
      if (batchModalProduct?._id) {
        const batchRes = await api.get(`/batches/product/${batchModalProduct._id}`);
        setBatchList(batchRes.data?.batches || []);
        setBatchModalProduct(batchRes.data?.product || batchModalProduct);
      }
    } catch (err) {
      setBatchFeedback({ type: "error", text: err.response?.data?.message || "Failed to delete batch." });
    } finally {
      setActionLoading(false);
    }
  };

  const onSaveStockUpdate = async (e) => {
    e.preventDefault();
    if (!isAdmin || !stockModalProduct) return;
    const raw = Number(stockAmount);
    if (!Number.isFinite(raw) || raw < 0) {
      alert("Please enter a valid non-negative quantity.");
      return;
    }
    const nextQty =
      stockUpdateMode === "add"
        ? Math.max(0, (Number(stockModalProduct.quantity) || 0) + Math.floor(raw))
        : Math.max(0, Math.floor(raw));

    setActionLoading(true);
    try {
      await api.put(`/products/${stockModalProduct._id}`, { quantity: nextQty });
      showSuccess(`Updated stock for "${stockModalProduct.name}" to ${nextQty} ${stockModalProduct.unit || "units"}.`);
      setStockModalProduct(null);
      setStockAmount("");
      fetchProducts(false);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update drug stock.");
    } finally {
      setActionLoading(false);
    }
  };

  // Filtered + Sorted Categories List
  const filteredCategoriesList = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    const list = categories.filter((c) => {
      if (q) {
        const matchName = (c.name || "").toLowerCase().includes(q);
        const matchDesc = (c.description || "").toLowerCase().includes(q);
        if (!matchName && !matchDesc) return false;
      }
      const stats = categoryStatsMap[c.name] || { drugCount: 0, totalStock: 0, lowStockCount: 0 };
      if (categoryStatusFilter === "has_stock" && stats.totalStock <= 0) return false;
      if (categoryStatusFilter === "low_stock" && stats.lowStockCount <= 0) return false;
      if (categoryStatusFilter === "empty" && stats.drugCount > 0) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      const sa = categoryStatsMap[a.name] || { drugCount: 0, totalStock: 0 };
      const sb = categoryStatsMap[b.name] || { drugCount: 0, totalStock: 0 };
      switch (categorySort) {
        case "name_desc":
          return (b.name || "").localeCompare(a.name || "");
        case "drugs_desc":
          return sb.drugCount - sa.drugCount || (a.name || "").localeCompare(b.name || "");
        case "stock_desc":
          return sb.totalStock - sa.totalStock || (a.name || "").localeCompare(b.name || "");
        case "name_asc":
        default:
          return (a.name || "").localeCompare(b.name || "");
      }
    });
  }, [categories, categorySearch, categoryStatusFilter, categorySort, categoryStatsMap]);

  // Drug Create Handler
  const onAddSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;

    const purchasedPrice = Number(form.purchasedPrice) || 0;
    const minSellingPrice = Number(form.minSellingPrice) || 0;

    if (minSellingPrice < purchasedPrice) {
      alert("Minimum selling price must be greater than or equal to purchase price.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      genericName: form.genericName.trim(),
      brandName: form.brandName.trim(),
      strength: form.strength.trim(),
      dosageForm: form.dosageForm,
      unit: form.unit,
      description: form.description.trim(),
      purchasedPrice,
      minSellingPrice,
      quantity: Number(form.quantity),
      lowStockThreshold: Number(form.lowStockThreshold) || 5,
      category: form.category
    };
    if (form.batchNumber.trim()) payload.batchNumber = form.batchNumber.trim();
    if (form.expiryDate) payload.expiryDate = form.expiryDate;
    if (form.manufacturingDate) payload.manufacturingDate = form.manufacturingDate;
    if (form.supplier.trim()) payload.supplier = form.supplier.trim();

    setActionLoading(true);
    try {
      await api.post("/products", payload);
      showSuccess(t("products.addedSuccess") || "Drug Added Successfully");
      setForm(defaultDrugForm);
      setShowAddModal(false);
      fetchProducts(false);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to add drug.");
    } finally {
      setActionLoading(false);
    }
  };

  // Drug Edit Handlers
  const onEdit = (product) => {
    if (!isAdmin) return;
    setEditingProduct(product);
    setEditForm({
      name: product.name || "",
      genericName: product.genericName || "",
      brandName: product.brandName || "",
      strength: product.strength || "",
      dosageForm: product.dosageForm || "",
      unit: product.unit || "",
      description: product.description || "",
      purchasedPrice: product.purchasedPrice ?? "",
      minSellingPrice: product.minSellingPrice ?? "",
      quantity: product.quantity ?? 0,
      category: product.category || "",
      lowStockThreshold: product.lowStockThreshold ?? 5
    });
  };

  const onSaveEdit = async (e) => {
    e.preventDefault();
    if (!isAdmin || !editingProduct) return;

    const purchasedPrice = Number(editForm.purchasedPrice) || 0;
    const minSellingPrice = Number(editForm.minSellingPrice) || 0;

    if (minSellingPrice < purchasedPrice) {
      alert("Minimum selling price must be greater than or equal to purchase price.");
      return;
    }

    const payload = {
      name: editForm.name.trim(),
      genericName: editForm.genericName.trim(),
      brandName: editForm.brandName.trim(),
      strength: editForm.strength.trim(),
      dosageForm: editForm.dosageForm,
      unit: editForm.unit,
      description: editForm.description.trim(),
      purchasedPrice,
      minSellingPrice,
      quantity: Number(editForm.quantity),
      lowStockThreshold: Number(editForm.lowStockThreshold) || 5,
      category: editForm.category
    };

    setActionLoading(true);
    try {
      await api.put(`/products/${editingProduct._id}`, payload);
      showSuccess(t("products.updatedSuccess") || "Drug Updated Successfully");
      setEditingProduct(null);
      fetchProducts(false);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update drug.");
    } finally {
      setActionLoading(false);
    }
  };

  // Safe Drug Delete Check + Confirm
  const onRequestDeleteDrug = async (product) => {
    if (!isAdmin) return;
    setDeletingProduct(product);
    setDeleteImpact(null);
    try {
      const res = await api.get(`/products/${product._id}/delete-check`);
      setDeleteImpact(res.data);
    } catch {
      setDeleteImpact({ quantity: product.quantity, salesCount: null });
    }
  };

  const onConfirmDelete = async () => {
    if (!isAdmin || !deletingProduct) return;
    setActionLoading(true);
    try {
      const res = await api.delete(`/products/${deletingProduct._id}`);
      setDeletingProduct(null);
      setDeleteImpact(null);
      fetchProducts(false);
      showSuccess(res.data?.message || "Drug deleted safely; historical transactions preserved.");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete drug.");
    } finally {
      setActionLoading(false);
    }
  };

  // Category CRUD Handlers
  const onAddCategory = async (e) => {
    e.preventDefault();
    if (!isAdmin || !catForm.name.trim()) return;
    setActionLoading(true);
    try {
      await api.post("/categories", {
        name: catForm.name.trim(),
        description: catForm.description.trim(),
        icon: catForm.icon,
        color: catForm.color
      });
      setCatForm(defaultCategoryForm);
      setShowAddCategoryModal(false);
      showSuccess(t("products.categoryAdded") || "Category added successfully");
      fetchCategories();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to add category.");
    } finally {
      setActionLoading(false);
    }
  };

  const onStartEditCategory = (cat) => {
    if (!isAdmin) return;
    setEditingCat(cat);
    setEditCatForm({
      name: cat.name || "",
      description: cat.description || "",
      icon: cat.icon || "pill",
      color: cat.color || "#168BFF"
    });
  };

  const onSaveEditCategory = async (e) => {
    e.preventDefault();
    if (!isAdmin || !editCatForm.name.trim() || !editingCat) return;
    setActionLoading(true);
    try {
      await api.put(`/categories/${editingCat._id}`, {
        name: editCatForm.name.trim(),
        description: editCatForm.description.trim(),
        icon: editCatForm.icon,
        color: editCatForm.color
      });
      setEditingCat(null);
      showSuccess(t("products.categoryUpdated") || "Category updated successfully");
      fetchCategories();
      fetchProducts(false);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update category.");
    } finally {
      setActionLoading(false);
    }
  };

  const onRequestDeleteCategory = (cat) => {
    if (!isAdmin) return;
    setDeletingCat(cat);
    setReassignTargetId("");
  };

  const onConfirmDeleteCategory = async () => {
    if (!isAdmin || !deletingCat) return;
    const assignedCount = categoryStatsMap[deletingCat.name]?.drugCount || 0;
    if (assignedCount > 0 && !reassignTargetId) {
      alert("Please select a target category to reassign assigned drugs before deleting.");
      return;
    }

    setActionLoading(true);
    try {
      const url = reassignTargetId
        ? `/categories/${deletingCat._id}?reassignTo=${encodeURIComponent(reassignTargetId)}`
        : `/categories/${deletingCat._id}`;
      const res = await api.delete(url);
      setDeletingCat(null);
      setReassignTargetId("");
      showSuccess(res.data?.message || "Category deleted safely.");
      fetchCategories();
      fetchProducts(false);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete category.");
    } finally {
      setActionLoading(false);
    }
  };

  const csvExport = useMemo(() => {
    const header = isAdmin
      ? ["Drug Name", "Generic Name", "Brand Name", "Category", "Strength", "Dosage Form", "Purchase Price", "Min Selling Price", "Stock Quantity", "Unit"]
      : ["Drug Name", "Generic Name", "Brand Name", "Category", "Strength", "Dosage Form", "Min Selling Price", "Stock Quantity", "Unit"];
    const rows = [
      header,
      ...filteredProducts.map((p) => [
        `"${(p.name || "").replace(/"/g, '""')}"`,
        `"${(p.genericName || "").replace(/"/g, '""')}"`,
        `"${(p.brandName || "").replace(/"/g, '""')}"`,
        `"${(p.category || "").replace(/"/g, '""')}"`,
        `"${(p.strength || "").replace(/"/g, '""')}"`,
        `"${(p.dosageForm || "").replace(/"/g, '""')}"`,
        ...(isAdmin ? [p.purchasedPrice || 0] : []),
        p.minSellingPrice || 0,
        p.quantity || 0,
        `"${(p.unit || "").replace(/"/g, '""')}"`
      ])
    ];
    return rows.map((row) => row.join(",")).join("\n");
  }, [filteredProducts, isAdmin]);

  if (initialLoading) {
    return <PageLoader loading={true} message="Loading Drug Stock Management center..." />;
  }

  if (loadError && !products.length) {
    return (
      <PageLoader
        loading={false}
        error={loadError}
        onRetry={() => {
          fetchProducts(true);
          fetchCategories();
        }}
      />
    );
  }

  return (
    <div className="stack" style={{ gap: "1.25rem" }}>
      {/* PHARMACY INVENTORY HERO HEADER */}
      <GlassPanel tier="high" className="pharmacy-hero-header dsm-hero-header">
        <div className="pharmacy-hero-header__top dsm-hero-top">
          <div className="pharmacy-page-header__brand dsm-hero-brand">
            <HanaLogo variant="icon" size="md" animated={true} className="dsm-hero-logo" />
            <div className="dsm-hero-text">
              <div className="pharmacy-page-header__eyebrow dsm-hero-eyebrow">
                <span className="dsm-hero-copy--desktop">HANA DRUG SHOP &rsaquo; DRUG STOCK MANAGEMENT</span>
                <span className="dsm-hero-copy--mobile">Hana Drug Shop &rsaquo; Drug Stock</span>
              </div>
              <h2 className="pharmacy-hero-header__title dsm-hero-title">
                {t("products.title") || "Drug Stock Management"}
              </h2>
              <p className="pharmacy-hero-header__welcome dsm-hero-desc">
                <span className="dsm-hero-copy--desktop">
                  Professional Pharmacy Inventory, Category Governance &amp; Pricing Control
                </span>
                <span className="dsm-hero-copy--mobile">
                  Manage drugs, batches, inventory, categories and pricing.
                </span>
              </p>
            </div>
          </div>

          <div className="dsm-hero-actions">
            <span className={`selling-mode-pill selling-mode-pill--${sellingPriceMode} dsm-mode-pill`}>
              <span className="selling-mode-pill__dot" />
              {sellingPriceMode === "fixed" ? "Fixed Price Mode" : "Manual Price Mode"}
            </span>

            <a
              className="btn btn-secondary dsm-btn mef-desktop-only"
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(csvExport)}`}
              download="hana_drug_stock.csv"
            >
              Export CSV
            </a>

            {canManageProducts && (
              <>
                {products.length > 0 && (
                  <button
                    type="button"
                    id="open-batch-management-btn"
                    className={`btn btn-secondary dsm-btn dsm-act-batch ${activeTab !== "inventory" ? "dsm-mobile-only-btn" : ""}`}
                    onClick={() => openBatchesForProduct(products[0], true)}
                  >
                    + Add Drug Batch
                  </button>
                )}
                <button
                  type="button"
                  className={`btn pos-checkout-btn dsm-btn dsm-act-drug ${activeTab !== "inventory" ? "dsm-mobile-only-btn" : ""}`}
                  onClick={() => {
                    setForm({ ...defaultDrugForm, category: selectedCategory || categories[0]?.name || "" });
                    setShowAddModal(true);
                  }}
                >
                  {`+ ${t("common.addProduct") || "Add Drug"}`}
                </button>
                <button
                  type="button"
                  className={`btn dsm-btn dsm-act-category ${activeTab === "categories" ? "pos-checkout-btn" : "btn-secondary dsm-mobile-only-btn"}`}
                  onClick={() => {
                    setCatForm(defaultCategoryForm);
                    setShowAddCategoryModal(true);
                  }}
                >
                  + Add Category
                </button>
              </>
            )}
          </div>
        </div>

        {/* SECTION VIEW TABS */}
        <div className="dsm-view-tabs" role="tablist" aria-label="Drug Stock Management Sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "inventory"}
            className={`dsm-view-tab ${activeTab === "inventory" ? "is-active" : ""}`}
            onClick={() => setActiveTab("inventory")}
          >
            <span>Drug Stock Inventory</span>
            <span className="dsm-tab-count">{products.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "categories"}
            className={`dsm-view-tab ${activeTab === "categories" ? "is-active" : ""}`}
            onClick={() => setActiveTab("categories")}
          >
            <span>Category Management</span>
            <span className="dsm-tab-count">{categories.length}</span>
          </button>
        </div>
      </GlassPanel>

      {/* FEEDBACK MESSAGES */}
      {message && (
        <div className="fpm-feedback fpm-feedback--success" role="status">
          {message}
        </div>
      )}
      {errorBanner && (
        <div className="fpm-feedback fpm-feedback--error" role="alert">
          {errorBanner}
        </div>
      )}

      {/* =========================================================
          TAB 1: DRUG STOCK INVENTORY
          ========================================================= */}
      {activeTab === "inventory" && (
        <>
          {isDashboardDrillDown && (
            <DrillDownBanner
              kpiKey={drillDownKpi}
              appliedFilterText={[
                stockFilter === "low_all"
                  ? "Stock Below Minimum Threshold (includes Out of Stock)"
                  : stockFilter === "critical"
                  ? "Critical Stock (<= 1 unit remaining)"
                  : stockFilter === "in_stock"
                  ? "In Stock Only"
                  : stockFilter === "out_of_stock"
                  ? "Out of Stock (0 units)"
                  : "All Registered Drugs",
                selectedCategory ? `Category: ${selectedCategory}` : "",
                search.trim() ? `Search: "${search.trim()}"` : ""
              ]
                .filter(Boolean)
                .join(" • ")}
              recordCount={filteredProducts.length}
              summaryLabel="Physical Stock Units"
              summaryValue={`${filteredProducts.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)} units`}
              onBack={() => navigate("/dashboard")}
              onClear={() => {
                setStockFilter("all");
                setSelectedCategory("");
                setSearch("");
                setSortBy("name_asc");
                setCurrentPage(1);
                setSearchParams({});
              }}
            />
          )}

          {/* DRUG STOCK DASHBOARD KPIs (Real DB values only) */}
          <div className="dsm-kpi-grid">
            <StatCard
              variant="floating"
              title="Registered Drugs"
              value={inventoryKpis.totalRegistered}
              subtitle="Catalog medicines & supplies"
              color="blue"
            />
            <StatCard
              variant="kpi"
              title="Available Stock"
              value={inventoryKpis.totalUnits}
              subtitle="Total physical units in stock"
              color="emerald"
            />
            <StatCard
              variant="analytical"
              title="Low-Stock Drugs"
              value={inventoryKpis.lowStockDrugs}
              subtitle="Below minimum threshold"
              color="amber"
            />
            <StatCard
              variant="analytical"
              title="Out-of-Stock"
              value={inventoryKpis.outOfStockDrugs}
              subtitle="Zero units currently stocked"
              color="red"
              isAlert={inventoryKpis.outOfStockDrugs > 0 && inventoryKpis.totalUnits > 0}
            />
            {isAdmin && (
              <StatCard
                variant="feature"
                title="Inventory Cost Value"
                value={formatCurrency(inventoryKpis.totalPurchaseVal)}
                subtitle={`Min Retail Value: ${formatCurrency(inventoryKpis.totalSellingVal)}`}
                color="sky"
              />
            )}
          </div>

          {/* SEARCH, CATEGORY, STOCK STATUS & SORT TOOLBAR (Desktop > 768px) */}
          <GlassPanel tier="minimal" className="dsm-filter-bar dsm-filter-bar--sticky mef-desktop-only">
            <div className="dsm-search-wrap">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                className="dsm-search-input"
                placeholder={t("common.searchProducts") || "Search drugs by name, generic, or strength..."}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button type="button" className="dsm-clear-btn" onClick={() => setSearch("")} aria-label="Clear search">
                  ✕
                </button>
              )}
            </div>

            <select
              className="dsm-filter-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="">All Categories ({categories.length})</option>
              {categories.map((c) => (
                <option key={c._id} value={c.name}>
                  {c.name} ({categoryStatsMap[c.name]?.drugCount || 0})
                </option>
              ))}
            </select>

            <select
              className="dsm-filter-select"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              aria-label="Filter by stock status"
            >
              <option value="all">All Stock Statuses</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low / Critical Stock</option>
              <option value="low_all">Below Threshold (incl. Out)</option>
              <option value="critical">Critical Stock (&lt;= 1)</option>
              <option value="out_of_stock">Out of Stock (0)</option>
            </select>

            <select
              className="dsm-filter-select"
              value={expiryFilter}
              onChange={(e) => setExpiryFilter(e.target.value)}
              aria-label="Filter by expiry status"
            >
              <option value="all">All Expiry Statuses</option>
              <option value="expiring_soon">Expiring Soon</option>
              <option value="expired">Expired Stock</option>
              <option value="normal">Active (Normal)</option>
              <option value="depleted">Depleted</option>
            </select>

            <select
              className="dsm-filter-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort drugs"
            >
              <option value="name_asc">Sort: Name (A–Z)</option>
              <option value="name_desc">Sort: Name (Z–A)</option>
              <option value="expiry_asc">Sort: Earliest Expiry</option>
              <option value="category">Sort: Category</option>
              <option value="stock_desc">Sort: Highest Stock</option>
              <option value="stock_asc">Sort: Lowest Stock</option>
              <option value="price_asc">Sort: Price Low–High</option>
              <option value="price_desc">Sort: Price High–Low</option>
            </select>
          </GlassPanel>

          {/* MOBILE PRIMARY SEARCH (ALWAYS VISIBLE) + EXPANDABLE STOCK FILTERS & ACTIONS */}
          <div className="dsm-mobile-controls-stack">
            <GlassPanel tier="minimal" className="dsm-mobile-search-card">
              <div className="dsm-search-wrap">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  className="dsm-search-input"
                  placeholder={t("common.searchProducts") || "Search drugs by name, generic, or strength..."}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search inventory drugs"
                />
                {search && (
                  <button type="button" className="dsm-clear-btn" onClick={() => setSearch("")} aria-label="Clear search">
                    ✕
                  </button>
                )}
              </div>
            </GlassPanel>

            <MobileExpandableFilters
              title="Stock Filters & Actions"
              panelId="stock-mobile-filters-panel"
              activeBadge={
                selectedCategory || stockFilter !== "all" || expiryFilter !== "all" || sortBy !== "name_asc"
                  ? "Active"
                  : ""
              }
            >
              <div className="mef-field-group">
                <label htmlFor="stock-mobile-cat-select" className="mef-label">
                  Category
                </label>
                <select
                  id="stock-mobile-cat-select"
                  className="mef-select"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                >
                  <option value="">All Categories ({categories.length})</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c.name}>
                      {c.name} ({categoryStatsMap[c.name]?.drugCount || 0})
                    </option>
                  ))}
                </select>
              </div>

              <div className="mef-field-group">
                <label htmlFor="stock-mobile-status-select" className="mef-label">
                  Stock Status
                </label>
                <select
                  id="stock-mobile-status-select"
                  className="mef-select"
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value)}
                >
                  <option value="all">All Stock Statuses</option>
                  <option value="in_stock">In Stock</option>
                  <option value="low_stock">Low / Critical Stock</option>
                  <option value="low_all">Below Threshold (incl. Out)</option>
                  <option value="critical">Critical Stock (&lt;= 1)</option>
                  <option value="out_of_stock">Out of Stock (0)</option>
                </select>
              </div>

              <div className="mef-field-group">
                <label htmlFor="stock-mobile-expiry-select" className="mef-label">
                  Expiry Status
                </label>
                <select
                  id="stock-mobile-expiry-select"
                  className="mef-select"
                  value={expiryFilter}
                  onChange={(e) => setExpiryFilter(e.target.value)}
                >
                  <option value="all">All Expiry Statuses</option>
                  <option value="expiring_soon">Expiring Soon</option>
                  <option value="expired">Expired Stock</option>
                  <option value="normal">Active (Normal)</option>
                  <option value="depleted">Depleted</option>
                </select>
              </div>

              <div className="mef-field-group">
                <label htmlFor="stock-mobile-sort-select" className="mef-label">
                  Sort Drugs
                </label>
                <select
                  id="stock-mobile-sort-select"
                  className="mef-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="name_asc">Sort: Name (A–Z)</option>
                  <option value="name_desc">Sort: Name (Z–A)</option>
                  <option value="expiry_asc">Sort: Earliest Expiry</option>
                  <option value="category">Sort: Category</option>
                  <option value="stock_desc">Sort: Highest Stock</option>
                  <option value="stock_asc">Sort: Lowest Stock</option>
                  <option value="price_asc">Sort: Price Low–High</option>
                  <option value="price_desc">Sort: Price High–Low</option>
                </select>
              </div>

              <div className="mef-actions-grid">
                <button
                  type="button"
                  className="btn btn-reset"
                  onClick={() => {
                    setSelectedCategory("");
                    setStockFilter("all");
                    setExpiryFilter("all");
                    setSortBy("name_asc");
                  }}
                >
                  Reset Filters
                </button>
                <a
                  className="btn btn-csv"
                  href={`data:text/csv;charset=utf-8,${encodeURIComponent(csvExport)}`}
                  download="hana_drug_stock.csv"
                >
                  Export CSV
                </a>
              </div>
            </MobileExpandableFilters>
          </div>

          {/* OPTIONAL BULK MANAGEMENT BAR (Admin Only, Safe Non-Destructive Category Reassignment) */}
          {isAdmin && selectedIds.length > 0 && (
            <div className="dsm-bulk-bar" role="region" aria-label="Bulk Drug Actions">
              <div className="dsm-bulk-bar__count">
                <strong>{selectedIds.length}</strong> drug(s) selected
              </div>
              <div className="dsm-bulk-bar__controls">
                <select
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  className="dsm-bulk-select"
                  aria-label="Bulk assign category"
                >
                  <option value="">-- Assign Category --</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c.name}>{c.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn pos-checkout-btn dsm-bulk-btn"
                  disabled={!bulkCategory || actionLoading}
                  onClick={onBulkAssignCategory}
                >
                  {actionLoading ? "Applying..." : "Apply Category"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary dsm-bulk-btn"
                  onClick={() => {
                    setSelectedIds([]);
                    setBulkCategory("");
                  }}
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* PROFESSIONAL PHARMACY INVENTORY TABLE (DESKTOP) + COMPACT RESPONSIVE LIST (MOBILE) */}
          <GlassPanel tier="minimal" className="dsm-inventory-shell">
            <div className="dsm-list-header">
              <div className="dsm-list-header__left">
                <h3 className="products-table-title">Drug Inventory List</h3>
                <span className="fpm-stat-pill fpm-stat-pill--ok">
                  {totalMatching} matching {totalMatching === 1 ? "drug" : "drugs"}
                </span>
                {selectedCategory && (
                  <button
                    type="button"
                    className="category-filter-clear"
                    onClick={() => setSelectedCategory("")}
                  >
                    Category: {selectedCategory} ✕
                  </button>
                )}
              </div>

              <div className="dsm-list-header__right">
                <label className="dsm-pagesize-label">
                  <span>Show</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="dsm-pagesize-select"
                    aria-label="Drugs per page"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                  <span>per page</span>
                </label>
                <span className="muted" style={{ fontSize: "0.78rem" }}>
                  Showing {pageStartDisplay}–{pageEndDisplay} of {totalMatching}
                </span>
              </div>
            </div>

            {/* 1. DESKTOP — DATA-DENSE PHARMACY INVENTORY TABLE */}
            <div className="dsm-desktop-table-wrap table-responsive">
              <table className="dsm-inventory-table">
                <thead>
                  <tr>
                    {isAdmin && (
                      <th className="dsm-col-check">
                        <input
                          type="checkbox"
                          checked={allOnPageSelected}
                          onChange={toggleSelectAllOnPage}
                          aria-label="Select all drugs on current page"
                        />
                      </th>
                    )}
                    <th>Drug</th>
                    <th>Category</th>
                    <th className="dsm-num-col">
                      {sellingPriceMode === "fixed" ? "Price (Min / Fixed)" : "Price (ETB)"}
                    </th>
                    <th className="dsm-num-col">Stock &amp; Batches</th>
                    <th>Expiry &amp; Status</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedProducts.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 7 : 6} className="no-results" style={{ padding: "2.4rem 1rem" }}>
                        No drugs match your current search or filter criteria.
                      </td>
                    </tr>
                  ) : (
                    paginatedProducts.map((product) => {
                      const status = getStockStatus(product);
                      const bs = product.batchSummary || {};
                      const expMeta = getExpiryBadgeMeta(bs.expiryStatus);
                      const isChecked = selectedIds.includes(product._id);
                      const metaParts = [product.genericName, product.strength, product.dosageForm || product.unit].filter(Boolean);
                      const deskMenuOpen = openMenuId === `desk-${product._id}`;

                      return (
                        <tr key={product._id} className={isChecked ? "is-selected" : ""}>
                          {isAdmin && (
                            <td className="dsm-col-check">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectRow(product._id)}
                                aria-label={`Select ${product.name}`}
                              />
                            </td>
                          )}
                          <td>
                            <div className="dsm-cell-drug">
                              <button
                                type="button"
                                className="dsm-drug-link"
                                onClick={() => setViewingProduct(product)}
                                title="View drug details"
                              >
                                {product.name}
                              </button>
                              <div className="dsm-cell-sub">
                                {metaParts.length > 0 ? metaParts.join(" • ") : (product.brandName || "Standard")}
                                {product.isSample && product.quantity === 0 ? " • Sample" : ""}
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="dsm-cat-badge">{product.category}</span>
                          </td>
                          <td className="dsm-num-col">
                            <span className="dsm-price-min">{formatCurrency(product.minSellingPrice || 0)}</span>
                            {sellingPriceMode === "fixed" && !(product.minSellingPrice > 0) && (
                              <span className="dsm-missing-dot" title="Missing price for Fixed Mode">!</span>
                            )}
                            {isAdmin && (
                              <div className="dsm-cell-sub">
                                Cost: {formatCurrency(product.purchasedPrice || 0)}
                              </div>
                            )}
                          </td>
                          <td className="dsm-num-col">
                            <div>
                              <strong className="dsm-qty-val">{product.quantity ?? 0}</strong>
                              {product.unit && <span className="dsm-qty-unit"> {product.unit}</span>}
                            </div>
                            <div style={{ marginTop: "0.2rem" }}>
                              <button
                                type="button"
                                className="dsm-batch-count-chip"
                                style={{ border: "none", cursor: "pointer" }}
                                onClick={() => openBatchesForProduct(product, false)}
                                title="Open drug batch list"
                              >
                                {bs.batchCount ?? 0} {(bs.batchCount ?? 0) === 1 ? "batch" : "batches"}
                              </button>
                            </div>
                            {bs.expiredQuantity > 0 && (
                              <div className="dsm-expired-split-note">
                                {bs.sellableQuantity} valid / {bs.expiredQuantity} exp
                              </div>
                            )}
                          </td>
                          <td>
                            <div>
                              <span className="dsm-expiry-date-text">
                                {bs.earliestExpiryDate || "—"}
                              </span>
                              {typeof bs.daysUntilEarliestExpiry === "number" && (
                                <span className="dsm-cell-sub" style={{ marginLeft: "0.35rem" }}>
                                  ({bs.daysUntilEarliestExpiry < 0
                                    ? `${Math.abs(bs.daysUntilEarliestExpiry)}d past`
                                    : bs.daysUntilEarliestExpiry === 0
                                      ? "Today"
                                      : `${bs.daysUntilEarliestExpiry}d left`})
                                </span>
                              )}
                            </div>
                            <div className="dsm-desktop-status-stack">
                              <span className={`dsm-status-pill dsm-status-pill--${expMeta.tone}`}>
                                {expMeta.label}
                              </span>
                              <span className={`dsm-status-pill dsm-status-pill--${status.tone}`}>
                                {status.label}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div className="dsm-row-actions" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                className="dsm-act-btn dsm-act-btn--batch"
                                onClick={() => openBatchesForProduct(product, false)}
                                title="Manage drug batches & expiry"
                              >
                                Batches ({bs.batchCount ?? 0})
                              </button>
                              {isAdmin && (
                                <button
                                  type="button"
                                  className="dsm-act-btn"
                                  onClick={() => onEdit(product)}
                                  title="Edit drug"
                                >
                                  Edit
                                </button>
                              )}
                              <button
                                type="button"
                                className="dsm-act-btn"
                                aria-label={`More actions for ${product.name}`}
                                aria-expanded={deskMenuOpen}
                                onClick={() => setOpenMenuId(deskMenuOpen ? null : `desk-${product._id}`)}
                              >
                                ⋮
                              </button>

                              {deskMenuOpen && (
                                <div className="dsm-desktop-menu" role="menu">
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="dsm-mobile-menu__item"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setViewingProduct(product);
                                    }}
                                  >
                                    View Details
                                  </button>
                                  {isAdmin && (
                                    <>
                                      <button
                                        type="button"
                                        role="menuitem"
                                        className="dsm-mobile-menu__item"
                                        onClick={() => {
                                          setOpenMenuId(null);
                                          openStockModal(product);
                                        }}
                                      >
                                        Update Stock
                                      </button>
                                      <button
                                        type="button"
                                        role="menuitem"
                                        className="dsm-mobile-menu__item dsm-mobile-menu__item--danger"
                                        onClick={() => {
                                          setOpenMenuId(null);
                                          onRequestDeleteDrug(product);
                                        }}
                                      >
                                        Safe Delete
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* 2. MOBILE — COMPACT RESPONSIVE DRUG LIST (<= 860px) */}
            <div className="dsm-mobile-list">
              {paginatedProducts.length === 0 ? (
                <div style={{ textAlign: "center", padding: "2rem 0.75rem", color: "var(--text-muted)", fontSize: "0.86rem" }}>
                  No drugs match your current search or filter criteria.
                </div>
              ) : (
                paginatedProducts.map((product) => {
                  const status = getStockStatus(product);
                  const bs = product.batchSummary || {};
                  const expMeta = getExpiryBadgeMeta(bs.expiryStatus);
                  const menuOpen = openMenuId === product._id;

                  return (
                    <div key={product._id} className="dsm-mobile-row">
                      <div className="dsm-mobile-row__main" onClick={() => setViewingProduct(product)}>
                        <div className="dsm-mobile-row__line1">
                          <strong className="dsm-mobile-row__name">{product.name}</strong>
                          {product.strength && (
                            <span className="dsm-mobile-row__strength">{product.strength}</span>
                          )}
                        </div>
                        <div className="dsm-mobile-row__line2">
                          <span>{product.category}</span>
                          {product.dosageForm && <span>• {product.dosageForm}</span>}
                          <span>• {bs.batchCount ?? 0} batch{(bs.batchCount ?? 0) === 1 ? "" : "es"}</span>
                          {bs.earliestExpiryDate && <span>• Exp {bs.earliestExpiryDate}</span>}
                        </div>
                      </div>

                      <div className="dsm-mobile-row__right">
                        <div className="dsm-mobile-row__metrics">
                          <span className="dsm-mobile-row__price">
                            {formatCurrency(product.minSellingPrice || 0)}
                          </span>
                          <div className="dsm-mobile-row__stock">
                            <span>{product.quantity ?? 0}</span>
                            <span className={`dsm-status-pill dsm-status-pill--compact dsm-status-pill--${status.tone}`}>
                              {status.key === "in_stock" ? "In Stock" : status.key === "out_of_stock" ? "Out" : "Low"}
                            </span>
                            <span className={`dsm-status-pill dsm-status-pill--compact dsm-status-pill--${expMeta.tone}`}>
                              {expMeta.label}
                            </span>
                          </div>
                        </div>

                        <div
                          className="dsm-mobile-menu-wrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="dsm-dots-btn"
                            aria-label={`Actions for ${product.name}`}
                            aria-expanded={menuOpen}
                            onClick={() => setOpenMenuId(menuOpen ? null : product._id)}
                          >
                            ⋮
                          </button>

                          {menuOpen && (
                            <div className="dsm-mobile-menu" role="menu">
                              <button
                                type="button"
                                role="menuitem"
                                className="dsm-mobile-menu__item"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setViewingProduct(product);
                                }}
                              >
                                View Details
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className="dsm-mobile-menu__item"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  openBatchesForProduct(product, false);
                                }}
                              >
                                Batch Management ({bs.batchCount ?? 0})
                              </button>
                              {isAdmin && (
                                <>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="dsm-mobile-menu__item"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      onEdit(product);
                                    }}
                                  >
                                    Edit Drug
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="dsm-mobile-menu__item"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      openStockModal(product);
                                    }}
                                  >
                                    Update Stock
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="dsm-mobile-menu__item dsm-mobile-menu__item--danger"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      onRequestDeleteDrug(product);
                                    }}
                                  >
                                    Delete Drug
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* 3. PAGINATION FOOTER BAR */}
            {totalMatching > 0 && (
              <div className="dsm-pagination-bar">
                <div className="dsm-pagination-info">
                  Page <strong>{safePage}</strong> of <strong>{totalPages}</strong> •{" "}
                  <span>{pageStartDisplay}–{pageEndDisplay} of {totalMatching} drugs</span>
                </div>

                <div className="dsm-pagination-controls">
                  <button
                    type="button"
                    className="btn btn-secondary dsm-page-btn"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    ← Prev
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((pg) => pg === 1 || pg === totalPages || Math.abs(pg - safePage) <= 1)
                    .reduce((acc, pg, idx, arr) => {
                      if (idx > 0 && pg - arr[idx - 1] > 1) {
                        acc.push("ellipsis-" + pg);
                      }
                      acc.push(pg);
                      return acc;
                    }, [])
                    .map((item) =>
                      typeof item === "string" ? (
                        <span key={item} className="dsm-page-ellipsis">…</span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          className={`btn dsm-page-num ${item === safePage ? "is-active" : "btn-secondary"}`}
                          onClick={() => setCurrentPage(item)}
                        >
                          {item}
                        </button>
                      )
                    )}

                  <button
                    type="button"
                    className="btn btn-secondary dsm-page-btn"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </GlassPanel>
        </>
      )}

      {/* =========================================================
          TAB 2: PHARMACY CATEGORY MANAGEMENT CENTER
          ========================================================= */}
      {activeTab === "categories" && (
        <>
          {/* CATEGORY DASHBOARD KPIs */}
          <div className="dsm-kpi-grid dsm-kpi-grid--4">
            <StatCard
              variant="feature"
              title="Total Categories"
              value={categoryKpis.totalCategories}
              subtitle="Configured therapeutic groups"
              color="blue"
            />
            <StatCard
              variant="kpi"
              title="Total Registered Drugs"
              value={inventoryKpis.totalRegistered}
              subtitle="Assigned across pharmacy categories"
              color="emerald"
            />
            <StatCard
              variant="floating"
              title="Categories With Stock"
              value={categoryKpis.withStock}
              subtitle="Ready for dispensing in POS"
              color="teal"
            />
            <StatCard
              variant="analytical"
              title="Low-Stock Categories"
              value={categoryKpis.withLowStock}
              subtitle="Contain items needing restock"
              color="amber"
            />
          </div>

          {/* CATEGORY SEARCH, FILTER, SORT & REFRESH BAR */}
          <GlassPanel tier="minimal" className="dsm-filter-bar">
            <div className="dsm-search-wrap">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                className="dsm-search-input"
                placeholder="Search pharmacy categories or descriptions..."
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
              />
              {categorySearch && (
                <button type="button" className="dsm-clear-btn" onClick={() => setCategorySearch("")} aria-label="Clear search">
                  ✕
                </button>
              )}
            </div>

            <select
              className="dsm-filter-select"
              value={categoryStatusFilter}
              onChange={(e) => setCategoryStatusFilter(e.target.value)}
              aria-label="Filter categories"
            >
              <option value="all">All Categories</option>
              <option value="has_stock">With Available Stock</option>
              <option value="low_stock">Contains Low Stock</option>
              <option value="empty">Empty Categories</option>
            </select>

            <select
              className="dsm-filter-select"
              value={categorySort}
              onChange={(e) => setCategorySort(e.target.value)}
              aria-label="Sort categories"
            >
              <option value="name_asc">Sort: A–Z</option>
              <option value="name_desc">Sort: Z–A</option>
              <option value="drugs_desc">Sort: Most Drugs</option>
              <option value="stock_desc">Sort: Most Stock</option>
            </select>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                fetchCategories();
                fetchProducts(false);
              }}
            >
              ↻ Refresh
            </button>
          </GlassPanel>

          {/* CATEGORY CARDS GRID */}
          <div className="dsm-cat-grid">
            {filteredCategoriesList.length === 0 ? (
              <GlassPanel tier="minimal" style={{ gridColumn: "1 / -1", textAlign: "center", padding: "2.5rem 1.25rem" }}>
                <p className="muted" style={{ margin: 0, fontWeight: 600 }}>
                  {categorySearch ? "No pharmacy categories match your search." : "No categories created yet."}
                </p>
              </GlassPanel>
            ) : (
              filteredCategoriesList.map((cat) => {
                const stats = categoryStatsMap[cat.name] || { drugCount: 0, totalStock: 0, lowStockCount: 0 };
                const catColor = cat.color || "#168BFF";
                return (
                  <GlassPanel
                    key={cat._id}
                    tier="moderate"
                    className="dsm-cat-card"
                    style={{ "--cat-accent": catColor }}
                  >
                    <div className="dsm-cat-card__top">
                      <div className="dsm-cat-card__icon" style={{ background: `${catColor}20`, color: catColor, borderColor: `${catColor}45` }}>
                        <CategoryIcon name={cat.icon || "pill"} size={22} />
                      </div>
                      <div className="dsm-cat-card__badges">
                        <span className="dsm-cat-pill">
                          {stats.drugCount} {stats.drugCount === 1 ? "drug" : "drugs"}
                        </span>
                        {stats.lowStockCount > 0 && (
                          <span className="dsm-cat-pill dsm-cat-pill--warn">
                            {stats.lowStockCount} low
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="dsm-cat-card__body">
                      <h4 className="dsm-cat-card__title">{cat.name}</h4>
                      <p className="dsm-cat-card__desc">
                        {cat.description || "Clinical pharmaceutical category."}
                      </p>
                    </div>

                    <div className="dsm-cat-card__meta">
                      <span>
                        Stock: <strong>{stats.totalStock}</strong> units
                      </span>
                    </div>

                    <div className="dsm-cat-card__footer">
                      <button
                        type="button"
                        className="btn btn-secondary dsm-cat-view-btn"
                        onClick={() => {
                          setSelectedCategory(cat.name);
                          setActiveTab("inventory");
                        }}
                      >
                        View Drugs →
                      </button>

                      {isAdmin && (
                        <div className="dsm-cat-actions">
                          <button
                            type="button"
                            className="category-action-btn category-action-btn--edit"
                            onClick={() => onStartEditCategory(cat)}
                            title={`Edit ${cat.name}`}
                            aria-label={`Edit ${cat.name}`}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="category-action-btn category-action-btn--delete"
                            onClick={() => onRequestDeleteCategory(cat)}
                            title={`Delete ${cat.name}`}
                            aria-label={`Delete ${cat.name}`}
                          >
                            Del
                          </button>
                        </div>
                      )}
                    </div>
                  </GlassPanel>
                );
              })
            )}
          </div>
        </>
      )}

      {/* =========================================================
          ADD DRUG MODAL (Multi-Section Mobile-Friendly)
          ========================================================= */}
      <Modal
        isOpen={isAdmin && showAddModal}
        onClose={() => setShowAddModal(false)}
        title={t("common.addProduct") || "Add New Drug"}
        maxWidth="600px"
      >
        <form onSubmit={onAddSubmit} className="dsm-modal-form">
          <div className="dsm-form-section">
            <h5 className="dsm-form-section__title">Basic Information</h5>
            <div className="dsm-form-grid">
              <div className="dsm-form-full">
                <label className="dsm-label">{t("products.name") || "Drug Name"} *</label>
                <input
                  placeholder="e.g., Amoxicillin 500mg Capsules"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Generic Name</label>
                <input
                  placeholder="e.g., Amoxicillin"
                  value={form.genericName}
                  onChange={(e) => setForm({ ...form, genericName: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Brand Name</label>
                <input
                  placeholder="Optional brand name"
                  value={form.brandName}
                  onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                />
              </div>
              <div className="dsm-form-full">
                <label className="dsm-label">{t("products.category") || "Category"} *</label>
                <select
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  <option value="">-- Select Pharmacy Category --</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="dsm-form-full">
                <label className="dsm-label">Description</label>
                <input
                  placeholder="Clinical usage or storage notes..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="dsm-form-section">
            <h5 className="dsm-form-section__title">Drug Specifications</h5>
            <div className="dsm-form-grid dsm-form-grid--3">
              <div>
                <label className="dsm-label">Strength</label>
                <input
                  placeholder="e.g., 500 mg"
                  value={form.strength}
                  onChange={(e) => setForm({ ...form, strength: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Dosage Form</label>
                <select
                  value={form.dosageForm}
                  onChange={(e) => setForm({ ...form, dosageForm: e.target.value })}
                >
                  <option value="">-- Select Form --</option>
                  {DOSAGE_FORM_OPTIONS.map((df) => (
                    <option key={df} value={df}>{df}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="dsm-label">Unit</label>
                <select
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                >
                  <option value="">-- Select Unit --</option>
                  {DRUG_UNIT_OPTIONS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="dsm-form-section">
            <h5 className="dsm-form-section__title">Pricing &amp; Inventory</h5>
            <div className="dsm-form-grid">
              <div>
                <label className="dsm-label">Purchase Price (ETB)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  placeholder="300.00"
                  value={form.purchasedPrice}
                  onChange={(e) => setForm({ ...form, purchasedPrice: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">
                  Min Selling Price (ETB)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  placeholder="400.00"
                  value={form.minSellingPrice}
                  onChange={(e) => setForm({ ...form, minSellingPrice: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Initial Stock Quantity *</label>
                <input
                  type="number"
                  min="0"
                  required
                  placeholder="0"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Low Stock Threshold</label>
                <input
                  type="number"
                  min="1"
                  placeholder="5"
                  value={form.lowStockThreshold}
                  onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                />
              </div>
            </div>
            <p className="muted" style={{ margin: "0.45rem 0 0", fontSize: "0.76rem" }}>
              Active selling mode ({sellingPriceMode === "fixed" ? "Fixed Price" : "Manual Entry"}): Min Selling Price acts as floor in Manual mode and exact price in Fixed mode.
            </p>
          </div>

          <div className="dsm-form-section">
            <h5 className="dsm-form-section__title">Initial Batch &amp; Expiry (Optional)</h5>
            <div className="dsm-form-grid">
              <div>
                <label className="dsm-label">Batch Number</label>
                <input
                  placeholder="e.g., B-2026-01"
                  value={form.batchNumber}
                  onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Expiry Date</label>
                <input
                  type="date"
                  value={form.expiryDate}
                  onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Manufacturing Date</label>
                <input
                  type="date"
                  value={form.manufacturingDate}
                  onChange={(e) => setForm({ ...form, manufacturingDate: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Supplier</label>
                <input
                  placeholder="Supplier name"
                  value={form.supplier}
                  onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="dsm-modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)} disabled={actionLoading}>
              {t("common.cancel") || "Cancel"}
            </button>
            <button type="submit" className="btn pos-checkout-btn" disabled={actionLoading}>
              {actionLoading ? "Saving..." : t("common.addProduct") || "Add Drug"}
            </button>
          </div>
        </form>
      </Modal>

      {/* =========================================================
          EDIT DRUG MODAL
          ========================================================= */}
      <Modal
        isOpen={isAdmin && !!editingProduct}
        onClose={() => setEditingProduct(null)}
        title={`Edit Drug: ${editingProduct?.name || ""}`}
        maxWidth="600px"
      >
        <form onSubmit={onSaveEdit} className="dsm-modal-form">
          <div className="dsm-form-section">
            <h5 className="dsm-form-section__title">Basic Information</h5>
            <div className="dsm-form-grid">
              <div className="dsm-form-full">
                <label className="dsm-label">{t("products.name") || "Drug Name"} *</label>
                <input
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Generic Name</label>
                <input
                  value={editForm.genericName}
                  onChange={(e) => setEditForm({ ...editForm, genericName: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Brand Name</label>
                <input
                  value={editForm.brandName}
                  onChange={(e) => setEditForm({ ...editForm, brandName: e.target.value })}
                />
              </div>
              <div className="dsm-form-full">
                <label className="dsm-label">{t("products.category") || "Category"} *</label>
                <select
                  required
                  value={editForm.category}
                  onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                >
                  <option value="">-- Select Pharmacy Category --</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="dsm-form-full">
                <label className="dsm-label">Description</label>
                <input
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="dsm-form-section">
            <h5 className="dsm-form-section__title">Drug Specifications</h5>
            <div className="dsm-form-grid dsm-form-grid--3">
              <div>
                <label className="dsm-label">Strength</label>
                <input
                  value={editForm.strength}
                  onChange={(e) => setEditForm({ ...editForm, strength: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Dosage Form</label>
                <select
                  value={editForm.dosageForm}
                  onChange={(e) => setEditForm({ ...editForm, dosageForm: e.target.value })}
                >
                  <option value="">-- Select Form --</option>
                  {DOSAGE_FORM_OPTIONS.map((df) => (
                    <option key={df} value={df}>{df}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="dsm-label">Unit</label>
                <select
                  value={editForm.unit}
                  onChange={(e) => setEditForm({ ...editForm, unit: e.target.value })}
                >
                  <option value="">-- Select Unit --</option>
                  {DRUG_UNIT_OPTIONS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="dsm-form-section">
            <h5 className="dsm-form-section__title">Pricing &amp; Inventory</h5>
            <div className="dsm-form-grid">
              <div>
                <label className="dsm-label">Purchase Price (ETB)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  value={editForm.purchasedPrice}
                  onChange={(e) => setEditForm({ ...editForm, purchasedPrice: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Min Selling Price (ETB)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  value={editForm.minSellingPrice}
                  onChange={(e) => setEditForm({ ...editForm, minSellingPrice: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Available Stock *</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={editForm.quantity}
                  onChange={(e) => setEditForm({ ...editForm, quantity: e.target.value })}
                />
              </div>
              <div>
                <label className="dsm-label">Low Stock Threshold</label>
                <input
                  type="number"
                  min="1"
                  value={editForm.lowStockThreshold}
                  onChange={(e) => setEditForm({ ...editForm, lowStockThreshold: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="dsm-modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setEditingProduct(null)} disabled={actionLoading}>
              {t("common.cancel") || "Cancel"}
            </button>
            <button type="submit" className="btn pos-checkout-btn" disabled={actionLoading}>
              {actionLoading ? "Updating..." : t("common.updateProduct") || "Update Drug"}
            </button>
          </div>
        </form>
      </Modal>

      {/* =========================================================
          SAFE DRUG DELETE CONFIRMATION MODAL
          ========================================================= */}
      <Modal
        isOpen={isAdmin && !!deletingProduct}
        onClose={() => {
          setDeletingProduct(null);
          setDeleteImpact(null);
        }}
        title="Safe Drug Removal"
        maxWidth="470px"
      >
        <div className="stack" style={{ gap: "1rem" }}>
          <p style={{ margin: 0, fontSize: "0.94rem" }}>
            Review inventory and transaction impact before removing this drug from the active catalog:
          </p>
          <div className="pos-missing-price-alert">
            <strong style={{ fontSize: "1.02rem" }}>{deletingProduct?.name}</strong>
            <div style={{ marginTop: "0.35rem", fontSize: "0.84rem" }}>
              Category: <strong>{deletingProduct?.category}</strong> • Current Stock:{" "}
              <strong>{deletingProduct?.quantity ?? 0} units</strong>
            </div>
            {deleteImpact && typeof deleteImpact.salesCount === "number" && (
              <div style={{ marginTop: "0.35rem", fontSize: "0.84rem" }}>
                Associated historical sales: <strong>{deleteImpact.salesCount}</strong> transaction(s).
                Historical sales and profit records will remain preserved.
              </div>
            )}
          </div>
          <div className="dsm-modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setDeletingProduct(null);
                setDeleteImpact(null);
              }}
              disabled={actionLoading}
            >
              {t("common.cancel") || "Cancel"}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={onConfirmDelete}
              disabled={actionLoading}
            >
              {actionLoading ? "Removing..." : "Confirm Safe Delete"}
            </button>
          </div>
        </div>
      </Modal>

      {/* =========================================================
          ADD CATEGORY MODAL
          ========================================================= */}
      <Modal
        isOpen={isAdmin && showAddCategoryModal}
        onClose={() => setShowAddCategoryModal(false)}
        title={t("products.addCategory") || "Add Pharmacy Category"}
        maxWidth="500px"
      >
        <form onSubmit={onAddCategory} className="stack" style={{ gap: "1rem" }}>
          <div>
            <label className="dsm-label">{t("products.categoryName") || "Category Name"} *</label>
            <input
              placeholder="e.g., Antibiotics"
              required
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              autoFocus
            />
          </div>
          <div>
            <label className="dsm-label">Description</label>
            <input
              placeholder="Short description of medicines in this category..."
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
            />
          </div>
          <div>
            <label className="dsm-label">Category Icon</label>
            <div className="dsm-icon-picker">
              {CATEGORY_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  title={opt.label}
                  className={`dsm-icon-pick-btn ${catForm.icon === opt.key ? "is-selected" : ""}`}
                  onClick={() => setCatForm({ ...catForm, icon: opt.key })}
                >
                  <CategoryIcon name={opt.key} size={18} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="dsm-label">Category Accent Color</label>
            <div className="dsm-color-picker">
              {CATEGORY_COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.hex}
                  type="button"
                  title={opt.label}
                  className={`dsm-color-swatch ${catForm.color === opt.hex ? "is-selected" : ""}`}
                  style={{ background: opt.hex }}
                  onClick={() => setCatForm({ ...catForm, color: opt.hex })}
                  aria-label={opt.label}
                />
              ))}
            </div>
          </div>
          <div className="dsm-modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setShowAddCategoryModal(false)} disabled={actionLoading}>
              {t("common.cancel") || "Cancel"}
            </button>
            <button type="submit" className="btn pos-checkout-btn" disabled={actionLoading}>
              {actionLoading ? "Creating..." : t("common.create") || "Create Category"}
            </button>
          </div>
        </form>
      </Modal>

      {/* =========================================================
          EDIT CATEGORY MODAL
          ========================================================= */}
      <Modal
        isOpen={isAdmin && !!editingCat}
        onClose={() => setEditingCat(null)}
        title={`Edit Category: ${editingCat?.name || ""}`}
        maxWidth="500px"
      >
        <form onSubmit={onSaveEditCategory} className="stack" style={{ gap: "1rem" }}>
          <div>
            <label className="dsm-label">{t("products.categoryName") || "Category Name"} *</label>
            <input
              required
              value={editCatForm.name}
              onChange={(e) => setEditCatForm({ ...editCatForm, name: e.target.value })}
              autoFocus
            />
          </div>
          <div>
            <label className="dsm-label">Description</label>
            <input
              value={editCatForm.description}
              onChange={(e) => setEditCatForm({ ...editCatForm, description: e.target.value })}
            />
          </div>
          <div>
            <label className="dsm-label">Category Icon</label>
            <div className="dsm-icon-picker">
              {CATEGORY_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  title={opt.label}
                  className={`dsm-icon-pick-btn ${editCatForm.icon === opt.key ? "is-selected" : ""}`}
                  onClick={() => setEditCatForm({ ...editCatForm, icon: opt.key })}
                >
                  <CategoryIcon name={opt.key} size={18} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="dsm-label">Category Accent Color</label>
            <div className="dsm-color-picker">
              {CATEGORY_COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.hex}
                  type="button"
                  title={opt.label}
                  className={`dsm-color-swatch ${editCatForm.color === opt.hex ? "is-selected" : ""}`}
                  style={{ background: opt.hex }}
                  onClick={() => setEditCatForm({ ...editCatForm, color: opt.hex })}
                  aria-label={opt.label}
                />
              ))}
            </div>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: "0.8rem" }}>
            Renaming this category automatically updates all assigned drugs while preserving stock and sales history.
          </p>
          <div className="dsm-modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setEditingCat(null)} disabled={actionLoading}>
              {t("common.cancel") || "Cancel"}
            </button>
            <button type="submit" className="btn pos-checkout-btn" disabled={actionLoading}>
              {actionLoading ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </Modal>

      {/* =========================================================
          SAFE CATEGORY DELETE MODAL (Prevents Accidental Drug Orphan/Loss)
          ========================================================= */}
      <Modal
        isOpen={isAdmin && !!deletingCat}
        onClose={() => {
          setDeletingCat(null);
          setReassignTargetId("");
        }}
        title="Safe Category Deletion"
        maxWidth="480px"
      >
        <div className="stack" style={{ gap: "1rem" }}>
          <p style={{ margin: 0, fontSize: "0.94rem" }}>
            You are about to remove category <strong>&ldquo;{deletingCat?.name}&rdquo;</strong>.
          </p>

          {(categoryStatsMap[deletingCat?.name]?.drugCount || 0) > 0 ? (
            <div className="stack" style={{ gap: "0.75rem" }}>
              <div className="pos-missing-price-alert">
                <strong>Safety Block:</strong>{" "}
                <strong>{categoryStatsMap[deletingCat?.name]?.drugCount} drug(s)</strong> are currently assigned to this category.
                Deleting it directly is blocked so no inventory or historical records are lost. Choose a category below to safely reassign those drugs first:
              </div>
              <div>
                <label className="dsm-label">Reassign Assigned Drugs To *</label>
                <select
                  value={reassignTargetId}
                  onChange={(e) => setReassignTargetId(e.target.value)}
                >
                  <option value="">-- Select Target Category --</option>
                  {categories
                    .filter((c) => c._id !== deletingCat?._id)
                    .map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          ) : (
            <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
              This category currently has 0 assigned drugs and can be safely deleted.
            </p>
          )}

          <div className="dsm-modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setDeletingCat(null);
                setReassignTargetId("");
              }}
              disabled={actionLoading}
            >
              {t("common.cancel") || "Cancel"}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={onConfirmDeleteCategory}
              disabled={
                actionLoading ||
                ((categoryStatsMap[deletingCat?.name]?.drugCount || 0) > 0 && !reassignTargetId)
              }
            >
              {actionLoading
                ? "Processing..."
                : (categoryStatsMap[deletingCat?.name]?.drugCount || 0) > 0
                  ? "Reassign & Delete Category"
                  : "Delete Category"}
            </button>
          </div>
        </div>
      </Modal>

      {/* =========================================================
          VIEW DRUG DETAILS MODAL
          ========================================================= */}
      <Modal
        isOpen={!!viewingProduct}
        onClose={() => setViewingProduct(null)}
        title={viewingProduct?.name || "Drug Details"}
        maxWidth="540px"
      >
        {viewingProduct && (() => {
          const st = getStockStatus(viewingProduct);
          return (
            <div className="stack" style={{ gap: "1rem" }}>
              <div className="dsm-detail-grid">
                <div>
                  <span className="dsm-detail-label">Generic Name</span>
                  <strong>{viewingProduct.genericName || "—"}</strong>
                </div>
                <div>
                  <span className="dsm-detail-label">Brand Name</span>
                  <strong>{viewingProduct.brandName || "—"}</strong>
                </div>
                <div>
                  <span className="dsm-detail-label">Category</span>
                  <strong>{viewingProduct.category}</strong>
                </div>
                <div>
                  <span className="dsm-detail-label">Strength &amp; Form</span>
                  <strong>
                    {[viewingProduct.strength, viewingProduct.dosageForm, viewingProduct.unit].filter(Boolean).join(" • ") || "—"}
                  </strong>
                </div>
                {isAdmin && (
                  <div>
                    <span className="dsm-detail-label">Purchase Price</span>
                    <strong>{formatCurrency(viewingProduct.purchasedPrice || 0)}</strong>
                  </div>
                )}
                <div>
                  <span className="dsm-detail-label">
                    {sellingPriceMode === "fixed" ? "Min / Fixed Selling Price" : "Minimum Selling Price"}
                  </span>
                  <strong style={{ color: "var(--text-success)" }}>
                    {formatCurrency(viewingProduct.minSellingPrice || 0)}
                  </strong>
                </div>
                <div>
                  <span className="dsm-detail-label">Available Stock</span>
                  <strong>
                    {viewingProduct.quantity ?? 0} {viewingProduct.unit || "units"}
                  </strong>
                </div>
                <div>
                  <span className="dsm-detail-label">Stock Status</span>
                  <span className={`dsm-status-pill dsm-status-pill--${st.tone}`}>
                    {st.label} (Min: {viewingProduct.lowStockThreshold || 5})
                  </span>
                </div>
              </div>

              {viewingProduct.description && (
                <div className="dsm-form-section">
                  <span className="dsm-detail-label">Notes / Description</span>
                  <p style={{ margin: "0.2rem 0 0", fontSize: "0.86rem" }}>{viewingProduct.description}</p>
                </div>
              )}

              <div className="dsm-modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    const target = viewingProduct;
                    setViewingProduct(null);
                    openBatchesForProduct(target, false);
                  }}
                >
                  Manage Batches
                </button>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        const target = viewingProduct;
                        setViewingProduct(null);
                        openStockModal(target);
                      }}
                    >
                      Update Stock
                    </button>
                    <button
                      type="button"
                      className="btn pos-checkout-btn"
                      onClick={() => {
                        const target = viewingProduct;
                        setViewingProduct(null);
                        onEdit(target);
                      }}
                    >
                      Edit Drug
                    </button>
                  </>
                )}
                <button type="button" className="btn btn-secondary" onClick={() => setViewingProduct(null)}>
                  Close
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* =========================================================
          DRUG BATCH MANAGEMENT & EXPIRY TRACKING MODAL
          ========================================================= */}
      <Modal
        isOpen={!!batchModalProduct}
        onClose={() => {
          setBatchModalProduct(null);
          setEditingBatch(null);
          setShowBatchForm(false);
          setDeletingBatch(null);
          setBatchFeedback(null);
        }}
        title={`Batch Management: ${batchModalProduct?.name || ""}`}
        maxWidth="920px"
      >
        {batchModalProduct && (() => {
          const bs = batchModalProduct.batchSummary || {};
          const filteredBatches = batchList.filter((b) => {
            if (batchStatusFilter !== "all" && b.statusKey !== batchStatusFilter) return false;
            const q = batchSearch.trim().toLowerCase();
            if (q) {
              const hay = `${b.batchNumber || ""} ${b.supplier || ""} ${b.notes || ""}`.toLowerCase();
              if (!hay.includes(q)) return false;
            }
            return true;
          });

          return (
            <div className="stack" style={{ gap: "1rem" }}>
              {/* Drug Switcher + Add Batch Action */}
              <div className="dsm-batch-toolbar">
                <div className="dsm-batch-drug-select">
                  <label className="dsm-label" htmlFor="batch-drug-switcher">Select Drug</label>
                  <select
                    id="batch-drug-switcher"
                    value={batchModalProduct._id}
                    onChange={(e) => {
                      const nextProd = products.find((p) => p._id === e.target.value);
                      if (nextProd) openBatchesForProduct(nextProd, showBatchForm);
                    }}
                  >
                    {products.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.quantity ?? 0} {p.unit || "units"})
                      </option>
                    ))}
                  </select>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    id="toggle-add-batch-form-btn"
                    className="btn pos-checkout-btn"
                    style={{ alignSelf: "flex-end", minHeight: "42px" }}
                    onClick={() => {
                      if (showBatchForm && !editingBatch) {
                        setShowBatchForm(false);
                      } else {
                        setEditingBatch(null);
                        setBatchFeedback(null);
                        setBatchForm({
                          ...defaultBatchForm,
                          productId: batchModalProduct._id,
                          purchasePrice: batchModalProduct.purchasedPrice ?? "",
                          sellingPrice: batchModalProduct.minSellingPrice ?? ""
                        });
                        setShowBatchForm(true);
                      }
                    }}
                  >
                    {showBatchForm && !editingBatch ? "Hide Batch Form" : "+ Add New Batch"}
                  </button>
                )}
              </div>

              {/* Drug Batch Summary Tiles */}
              <div className="dsm-batch-summary-grid">
                <div className="dsm-batch-summary-tile">
                  <span>Total Batches</span>
                  <strong>{batchList.length}</strong>
                </div>
                <div className="dsm-batch-summary-tile">
                  <span>Valid Sellable Qty</span>
                  <strong style={{ color: "var(--text-success)" }}>{bs.sellableQuantity ?? batchModalProduct.quantity ?? 0}</strong>
                </div>
                <div className="dsm-batch-summary-tile">
                  <span>Expired Blocked Qty</span>
                  <strong style={{ color: (bs.expiredQuantity || 0) > 0 ? "var(--text-danger)" : "var(--text-muted)" }}>
                    {bs.expiredQuantity ?? 0}
                  </strong>
                </div>
                <div className="dsm-batch-summary-tile">
                  <span>Earliest Valid Expiry</span>
                  <strong>{bs.earliestExpiryDate || "—"}</strong>
                </div>
              </div>

              {batchFeedback && (
                <div
                  className={`fpm-feedback ${batchFeedback.type === "error" ? "fpm-feedback--error" : "fpm-feedback--success"}`}
                  role="status"
                >
                  {batchFeedback.text}
                </div>
              )}

              {/* Add / Edit Batch Form */}
              {isAdmin && showBatchForm && (
                <form onSubmit={handleSaveBatch} className="dsm-form-section dsm-batch-form" id="batch-entry-form">
                  <div className="row-between" style={{ marginBottom: "0.5rem" }}>
                    <h5 className="dsm-form-section__title" style={{ margin: 0 }}>
                      {editingBatch ? `Edit Batch: ${editingBatch.batchNumber}` : `Add Drug Batch for ${batchModalProduct.name}`}
                    </h5>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: "0.32rem 0.75rem", fontSize: "0.78rem", minHeight: "34px" }}
                      onClick={() => {
                        setShowBatchForm(false);
                        setEditingBatch(null);
                      }}
                    >
                      Close
                    </button>
                  </div>

                  <div className="dsm-form-grid dsm-form-grid--3">
                    <div>
                      <label className="dsm-label" htmlFor="batch-number-input">Batch Number *</label>
                      <input
                        id="batch-number-input"
                        required
                        placeholder="e.g., LOT-2027-A"
                        value={batchForm.batchNumber}
                        onChange={(e) => setBatchForm({ ...batchForm, batchNumber: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="dsm-label" htmlFor="batch-quantity-input">
                        {editingBatch ? "Remaining Quantity *" : "Batch Quantity *"}
                      </label>
                      <input
                        id="batch-quantity-input"
                        type="number"
                        min={editingBatch ? "0" : "1"}
                        required
                        placeholder="50"
                        value={batchForm.quantity}
                        onChange={(e) => setBatchForm({ ...batchForm, quantity: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="dsm-label" htmlFor="batch-expiry-input">Expiry Date *</label>
                      <input
                        id="batch-expiry-input"
                        type="date"
                        required
                        value={batchForm.expiryDate}
                        onChange={(e) => setBatchForm({ ...batchForm, expiryDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="dsm-label" htmlFor="batch-mfg-input">Manufacturing Date</label>
                      <input
                        id="batch-mfg-input"
                        type="date"
                        value={batchForm.manufacturingDate}
                        onChange={(e) => setBatchForm({ ...batchForm, manufacturingDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="dsm-label" htmlFor="batch-purchase-input">Purchase Price (ETB)</label>
                      <input
                        id="batch-purchase-input"
                        type="number"
                        step="0.01"
                        min="0"
                        value={batchForm.purchasePrice}
                        onChange={(e) => setBatchForm({ ...batchForm, purchasePrice: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="dsm-label" htmlFor="batch-selling-input">Selling Price (ETB)</label>
                      <input
                        id="batch-selling-input"
                        type="number"
                        step="0.01"
                        min="0"
                        value={batchForm.sellingPrice}
                        onChange={(e) => setBatchForm({ ...batchForm, sellingPrice: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="dsm-label" htmlFor="batch-supplier-input">Supplier</label>
                      <input
                        id="batch-supplier-input"
                        placeholder="Supplier / Distributor"
                        value={batchForm.supplier}
                        onChange={(e) => setBatchForm({ ...batchForm, supplier: e.target.value })}
                      />
                    </div>
                    <div className="dsm-form-full">
                      <label className="dsm-label" htmlFor="batch-notes-input">Notes</label>
                      <input
                        id="batch-notes-input"
                        placeholder="Storage or invoice reference..."
                        value={batchForm.notes}
                        onChange={(e) => setBatchForm({ ...batchForm, notes: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="dsm-modal-actions" style={{ marginTop: "0.85rem" }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={actionLoading}
                      onClick={() => {
                        setShowBatchForm(false);
                        setEditingBatch(null);
                      }}
                    >
                      Cancel
                    </button>
                    <button type="submit" id="save-batch-submit-btn" className="btn pos-checkout-btn" disabled={actionLoading}>
                      {actionLoading ? "Saving Batch..." : editingBatch ? "Update Batch" : "Save Batch"}
                    </button>
                  </div>
                </form>
              )}

              {/* Search & Filter Existing Batches */}
              <div className="dsm-batch-filter-row">
                <input
                  type="text"
                  placeholder="Search batch number or supplier..."
                  value={batchSearch}
                  onChange={(e) => setBatchSearch(e.target.value)}
                />
                <select
                  className="dsm-filter-select"
                  value={batchStatusFilter}
                  onChange={(e) => setBatchStatusFilter(e.target.value)}
                  aria-label="Filter batches by status"
                >
                  <option value="all">All Statuses ({batchList.length})</option>
                  <option value="active">Active</option>
                  <option value="expiring_soon">Expiring Soon</option>
                  <option value="expired">Expired</option>
                  <option value="depleted">Depleted</option>
                </select>
              </div>

              {deletingBatch && (
                <div className="pos-missing-price-alert" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.6rem" }}>
                  <span>Delete batch <strong>{deletingBatch.batchNumber}</strong> ({deletingBatch.remainingQuantity} units remaining)?</span>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button type="button" className="btn btn-secondary" onClick={() => setDeletingBatch(null)} disabled={actionLoading}>
                      Cancel
                    </button>
                    <button type="button" className="btn btn-danger" onClick={() => handleDeleteBatch(deletingBatch)} disabled={actionLoading}>
                      Confirm Delete
                    </button>
                  </div>
                </div>
              )}

              {batchLoading ? (
                <p className="muted" style={{ textAlign: "center", padding: "1.5rem" }}>Loading batch records...</p>
              ) : filteredBatches.length === 0 ? (
                <p className="muted" style={{ textAlign: "center", padding: "1.5rem" }}>
                  No batches match your filter for this drug.
                </p>
              ) : (
                <>
                  {/* Desktop Batch Table */}
                  <div className="table-responsive dsm-batch-desktop-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Batch # &amp; Supplier</th>
                          <th className="dsm-num-col">Remaining Qty</th>
                          {isAdmin && <th className="dsm-num-col">Purchase</th>}
                          <th>Expiry Date</th>
                          <th>Days Left</th>
                          <th>Status</th>
                          {isAdmin && <th style={{ textAlign: "right" }}>Actions</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBatches.map((b) => {
                          const tone =
                            b.statusKey === "expired"
                              ? "danger"
                              : b.statusKey === "expiring_soon"
                                ? "warning"
                                : b.statusKey === "depleted"
                                  ? "muted"
                                  : "healthy";
                          const daysText =
                            b.daysRemaining < 0
                              ? `-${Math.abs(b.daysRemaining)}d`
                              : b.daysRemaining === 0
                                ? "Today"
                                : `${b.daysRemaining}d`;
                          return (
                            <tr key={b._id}>
                              <td>
                                <strong>{b.batchNumber}</strong>
                                <div className="muted" style={{ fontSize: "0.73rem" }}>
                                  {b.supplier || "—"}
                                  {b.isInitialStockMigration ? " • Initial 2028-01-01" : ""}
                                </div>
                              </td>
                              <td className="dsm-num-col">
                                <strong>{b.remainingQuantity}</strong> / {b.initialQuantity}
                              </td>
                              {isAdmin && (
                                <td className="dsm-num-col">{formatCurrency(b.purchasePrice || 0)}</td>
                              )}
                              <td>{b.expiryDateFormatted}</td>
                              <td>{daysText}</td>
                              <td>
                                <span className={`dsm-status-pill dsm-status-pill--${tone}`}>
                                  {b.status}
                                </span>
                              </td>
                              {isAdmin && (
                                <td>
                                  <div className="dsm-row-actions">
                                    <button
                                      type="button"
                                      className="dsm-act-btn"
                                      onClick={() => {
                                        setEditingBatch(b);
                                        setBatchForm({
                                          productId: batchModalProduct._id,
                                          batchNumber: b.batchNumber || "",
                                          quantity: String(b.remainingQuantity ?? 0),
                                          purchasePrice: String(b.purchasePrice ?? ""),
                                          sellingPrice: String(b.sellingPrice ?? ""),
                                          manufacturingDate: b.manufacturingDateFormatted || "",
                                          expiryDate: b.expiryDateFormatted || "",
                                          supplier: b.supplier || "",
                                          notes: b.notes || ""
                                        });
                                        setShowBatchForm(true);
                                      }}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      className="dsm-act-btn dsm-act-btn--delete"
                                      onClick={() => setDeletingBatch(b)}
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Compact Batch Cards */}
                  <div className="dsm-batch-mobile-list">
                    {filteredBatches.map((b) => {
                      const tone =
                        b.statusKey === "expired"
                          ? "danger"
                          : b.statusKey === "expiring_soon"
                            ? "warning"
                            : b.statusKey === "depleted"
                              ? "muted"
                              : "healthy";
                      const daysText =
                        b.daysRemaining < 0
                          ? `Expired ${Math.abs(b.daysRemaining)}d ago`
                          : b.daysRemaining === 0
                            ? "Expires Today"
                            : `${b.daysRemaining}d left`;
                      const isExpanded = Boolean(expandedBatchIds[b._id]);
                      const startEditThisBatch = (focusQty = false) => {
                        setEditingBatch(b);
                        setBatchForm({
                          productId: batchModalProduct._id,
                          batchNumber: b.batchNumber || "",
                          quantity: String(b.remainingQuantity ?? 0),
                          purchasePrice: String(b.purchasePrice ?? ""),
                          sellingPrice: String(b.sellingPrice ?? ""),
                          manufacturingDate: b.manufacturingDateFormatted || "",
                          expiryDate: b.expiryDateFormatted || "",
                          supplier: b.supplier || "",
                          notes: b.notes || ""
                        });
                        setShowBatchForm(true);
                        if (focusQty) {
                          setTimeout(() => {
                            document.querySelector("#batch-quantity-input")?.focus();
                          }, 60);
                        }
                      };

                      return (
                        <div key={b._id} className="dsm-batch-mobile-card">
                          <div className="dsm-batch-mobile-card__top">
                            <div style={{ minWidth: 0 }}>
                              <div className="dsm-batch-mobile-card__drug">{batchModalProduct.name}</div>
                              <div className="dsm-batch-mobile-card__num">
                                Batch: <strong>{b.batchNumber}</strong>
                              </div>
                            </div>
                            <span className={`dsm-status-pill dsm-status-pill--compact dsm-status-pill--${tone}`}>
                              {b.status}
                            </span>
                          </div>

                          <div className="dsm-batch-mobile-card__kv">
                            <div>
                              <span className="dsm-detail-label">Remaining Qty</span>
                              <strong>{b.remainingQuantity} / {b.initialQuantity}</strong>
                            </div>
                            <div>
                              <span className="dsm-detail-label">Expiry Date</span>
                              <strong>{b.expiryDateFormatted}</strong>
                            </div>
                            <div>
                              <span className="dsm-detail-label">Days Remaining</span>
                              <strong>{daysText}</strong>
                            </div>
                            {isAdmin && (
                              <div>
                                <span className="dsm-detail-label">Purchase Price</span>
                                <strong>{formatCurrency(b.purchasePrice || 0)}</strong>
                              </div>
                            )}
                          </div>

                          {isExpanded && (
                            <div className="dsm-batch-mobile-card__extra">
                              <div><span>Selling Price:</span> <strong>{formatCurrency(b.sellingPrice || batchModalProduct.minSellingPrice || 0)}</strong></div>
                              <div><span>Supplier:</span> <strong>{b.supplier || "—"}</strong></div>
                              <div><span>Mfg Date:</span> <strong>{b.manufacturingDateFormatted || "—"}</strong></div>
                              <div><span>Date Added:</span> <strong>{b.createdAt ? new Date(b.createdAt).toLocaleDateString() : "—"}</strong></div>
                              {b.notes && <div><span>Notes:</span> <strong>{b.notes}</strong></div>}
                            </div>
                          )}

                          <div className="dsm-batch-mobile-card__actions">
                            <button
                              type="button"
                              className="dsm-act-btn"
                              onClick={() =>
                                setExpandedBatchIds((prev) => ({ ...prev, [b._id]: !prev[b._id] }))
                              }
                            >
                              {isExpanded ? "Hide Details" : "View Details"}
                            </button>
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  className="dsm-act-btn"
                                  onClick={() => startEditThisBatch(false)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="dsm-act-btn dsm-act-btn--stock"
                                  onClick={() => startEditThisBatch(true)}
                                >
                                  Update Qty
                                </button>
                                <button
                                  type="button"
                                  className="dsm-act-btn dsm-act-btn--delete"
                                  onClick={() => setDeletingBatch(b)}
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* =========================================================
          UPDATE STOCK MODAL (Admin Only Quick Restock / Set)
          ========================================================= */}
      <Modal
        isOpen={isAdmin && !!stockModalProduct}
        onClose={() => {
          setStockModalProduct(null);
          setStockAmount("");
        }}
        title={`Update Stock: ${stockModalProduct?.name || ""}`}
        maxWidth="460px"
      >
        {stockModalProduct && (
          <form onSubmit={onSaveStockUpdate} className="stack" style={{ gap: "1rem" }}>
            <div className="dsm-form-section" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span className="dsm-detail-label">Current Stock</span>
                <strong style={{ fontSize: "1.1rem" }}>
                  {stockModalProduct.quantity ?? 0} {stockModalProduct.unit || "units"}
                </strong>
              </div>
              <div>
                <span className="dsm-detail-label">Threshold</span>
                <strong>{stockModalProduct.lowStockThreshold || 5}</strong>
              </div>
            </div>

            <div className="dsm-stock-mode-toggle">
              <button
                type="button"
                className={`btn ${stockUpdateMode === "add" ? "pos-checkout-btn" : "btn-secondary"}`}
                onClick={() => setStockUpdateMode("add")}
              >
                + Add Restock Units
              </button>
              <button
                type="button"
                className={`btn ${stockUpdateMode === "set" ? "pos-checkout-btn" : "btn-secondary"}`}
                onClick={() => setStockUpdateMode("set")}
              >
                = Set Exact Quantity
              </button>
            </div>

            <div>
              <label className="dsm-label">
                {stockUpdateMode === "add" ? "Units to Add *" : "New Exact Stock Quantity *"}
              </label>
              <input
                type="number"
                min="0"
                required
                autoFocus
                placeholder={stockUpdateMode === "add" ? "e.g., 50" : String(stockModalProduct.quantity ?? 0)}
                value={stockAmount}
                onChange={(e) => setStockAmount(e.target.value)}
              />
              {stockAmount !== "" && Number.isFinite(Number(stockAmount)) && (
                <p className="muted" style={{ margin: "0.35rem 0 0", fontSize: "0.82rem" }}>
                  New total stock will be:{" "}
                  <strong>
                    {stockUpdateMode === "add"
                      ? Math.max(0, (Number(stockModalProduct.quantity) || 0) + Math.floor(Number(stockAmount)))
                      : Math.max(0, Math.floor(Number(stockAmount)))}{" "}
                    {stockModalProduct.unit || "units"}
                  </strong>
                </p>
              )}
            </div>

            <div className="dsm-modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setStockModalProduct(null);
                  setStockAmount("");
                }}
                disabled={actionLoading}
              >
                {t("common.cancel") || "Cancel"}
              </button>
              <button type="submit" className="btn pos-checkout-btn" disabled={actionLoading}>
                {actionLoading ? "Updating..." : "Save Stock"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
