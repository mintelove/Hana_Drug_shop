import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "./AuthContext";
import { useSocket } from "../hooks/useSocket";
import { formatLocalDate } from "../utils/datePeriods";

const computeFallbackWindow = (days = 30) => {
  const safeDays = Math.min(3650, Math.max(1, Number.parseInt(days, 10) || 30));
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - (safeDays - 1));
  return {
    days: safeDays,
    minAllowedDate: formatLocalDate(start),
    maxAllowedDate: formatLocalDate(end)
  };
};

const defaultWindow = computeFallbackWindow(30);

const SellingModeContext = createContext({
  sellingPriceMode: "manual",
  modeLoading: false,
  modeUpdatedAt: null,
  salesmanCanViewProfit: false,
  salesmanVisibilityDays: 30,
  minAllowedDate: defaultWindow.minAllowedDate,
  maxAllowedDate: defaultWindow.maxAllowedDate,
  visibilityUpdatedAt: null,
  expiryAlertDays: 60,
  expirySettingsUpdatedAt: null,
  refreshSellingMode: async () => "manual",
  refreshSalesmanVisibility: async () => ({ salesmanCanViewProfit: false, salesmanVisibilityDays: 30 }),
  saveSellingPriceMode: async () => {},
  saveSalesmanVisibility: async () => {},
  saveExpiryAlertSettings: async () => {}
});

export const SellingModeProvider = ({ children }) => {
  const { user } = useAuth();
  const [sellingPriceMode, setSellingPriceMode] = useState("manual");
  const [modeLoading, setModeLoading] = useState(false);
  const [modeUpdatedAt, setModeUpdatedAt] = useState(null);

  const [salesmanCanViewProfit, setSalesmanCanViewProfit] = useState(false);
  const [salesmanVisibilityDays, setSalesmanVisibilityDays] = useState(30);
  const [minAllowedDate, setMinAllowedDate] = useState(defaultWindow.minAllowedDate);
  const [maxAllowedDate, setMaxAllowedDate] = useState(defaultWindow.maxAllowedDate);
  const [visibilityUpdatedAt, setVisibilityUpdatedAt] = useState(null);
  const [expiryAlertDays, setExpiryAlertDays] = useState(60);
  const [expirySettingsUpdatedAt, setExpirySettingsUpdatedAt] = useState(null);

  const applyVisibilityPayload = useCallback((payload) => {
    const canView = Boolean(payload?.salesmanCanViewProfit);
    const days = Math.min(3650, Math.max(1, Number(payload?.salesmanVisibilityDays) || 30));
    const fallback = computeFallbackWindow(days);
    setSalesmanCanViewProfit(canView);
    setSalesmanVisibilityDays(fallback.days);
    setMinAllowedDate(payload?.minAllowedDate || fallback.minAllowedDate);
    setMaxAllowedDate(payload?.maxAllowedDate || fallback.maxAllowedDate);
    if (payload?.updatedAt) {
      setVisibilityUpdatedAt(payload.updatedAt);
    }
  }, []);

  const refreshSellingMode = useCallback(async () => {
    if (!user) {
      setSellingPriceMode("manual");
      setModeUpdatedAt(null);
      setSalesmanCanViewProfit(false);
      const fb = computeFallbackWindow(30);
      setSalesmanVisibilityDays(fb.days);
      setMinAllowedDate(fb.minAllowedDate);
      setMaxAllowedDate(fb.maxAllowedDate);
      setVisibilityUpdatedAt(null);
      return "manual";
    }
    try {
      setModeLoading(true);
      const res = await api.get("/settings/selling-price-mode");
      const mode = res.data?.sellingPriceMode === "fixed" ? "fixed" : "manual";
      setSellingPriceMode(mode);
      setModeUpdatedAt(res.data?.updatedAt || null);
      if (typeof res.data?.salesmanCanViewProfit === "boolean" || res.data?.salesmanVisibilityDays) {
        applyVisibilityPayload(res.data);
      }
      if (res.data?.expiryAlertDays) {
        setExpiryAlertDays(Math.min(3650, Math.max(1, Number(res.data.expiryAlertDays) || 60)));
        if (res.data?.updatedAt) setExpirySettingsUpdatedAt(res.data.updatedAt);
      }
      return mode;
    } catch {
      return "manual";
    } finally {
      setModeLoading(false);
    }
  }, [user, applyVisibilityPayload]);

  const refreshSalesmanVisibility = useCallback(async () => {
    if (!user) return { salesmanCanViewProfit: false, salesmanVisibilityDays: 30 };
    try {
      const res = await api.get("/settings/salesman-visibility");
      applyVisibilityPayload(res.data);
      return res.data;
    } catch {
      return { salesmanCanViewProfit, salesmanVisibilityDays };
    }
  }, [user, applyVisibilityPayload, salesmanCanViewProfit, salesmanVisibilityDays]);

  useEffect(() => {
    refreshSellingMode();
  }, [refreshSellingMode]);

  useSocket("stock:update", (payload) => {
    if (!user) return;
    if (payload?.type === "selling-mode-updated" && payload?.sellingPriceMode) {
      setSellingPriceMode(payload.sellingPriceMode === "fixed" ? "fixed" : "manual");
      setModeUpdatedAt(new Date().toISOString());
    } else if (payload?.type === "salesman-visibility-updated") {
      applyVisibilityPayload({ ...payload, updatedAt: new Date().toISOString() });
    } else if (payload?.type === "expiry-settings-updated" && payload?.expiryAlertDays) {
      setExpiryAlertDays(Math.min(3650, Math.max(1, Number(payload.expiryAlertDays) || 60)));
      setExpirySettingsUpdatedAt(new Date().toISOString());
    }
  });

  const saveSellingPriceMode = useCallback(async (nextMode) => {
    const res = await api.put("/settings/selling-price-mode", {
      sellingPriceMode: nextMode
    });
    const mode = res.data?.sellingPriceMode === "fixed" ? "fixed" : "manual";
    setSellingPriceMode(mode);
    setModeUpdatedAt(res.data?.updatedAt || new Date().toISOString());
    return res.data;
  }, []);

  const saveSalesmanVisibility = useCallback(
    async ({ salesmanCanViewProfit: nextCanView, salesmanVisibilityDays: nextDays }) => {
      const res = await api.put("/settings/salesman-visibility", {
        salesmanCanViewProfit: Boolean(nextCanView),
        salesmanVisibilityDays: Number(nextDays)
      });
      applyVisibilityPayload({ ...res.data, updatedAt: res.data?.updatedAt || new Date().toISOString() });
      return res.data;
    },
    [applyVisibilityPayload]
  );

  const saveExpiryAlertSettings = useCallback(async (nextDays) => {
    const res = await api.put("/settings/expiry-alerts", {
      expiryAlertDays: Number(nextDays)
    });
    const days = Math.min(3650, Math.max(1, Number(res.data?.expiryAlertDays) || Number(nextDays) || 60));
    setExpiryAlertDays(days);
    setExpirySettingsUpdatedAt(res.data?.updatedAt || new Date().toISOString());
    return res.data;
  }, []);

  const value = useMemo(
    () => ({
      sellingPriceMode,
      modeLoading,
      modeUpdatedAt,
      salesmanCanViewProfit,
      salesmanVisibilityDays,
      minAllowedDate,
      maxAllowedDate,
      visibilityUpdatedAt,
      expiryAlertDays,
      expirySettingsUpdatedAt,
      refreshSellingMode,
      refreshSalesmanVisibility,
      saveSellingPriceMode,
      saveSalesmanVisibility,
      saveExpiryAlertSettings
    }),
    [
      sellingPriceMode,
      modeLoading,
      modeUpdatedAt,
      salesmanCanViewProfit,
      salesmanVisibilityDays,
      minAllowedDate,
      maxAllowedDate,
      visibilityUpdatedAt,
      expiryAlertDays,
      expirySettingsUpdatedAt,
      refreshSellingMode,
      refreshSalesmanVisibility,
      saveSellingPriceMode,
      saveSalesmanVisibility,
      saveExpiryAlertSettings
    ]
  );

  return (
    <SellingModeContext.Provider value={value}>
      {children}
    </SellingModeContext.Provider>
  );
};

export const useSellingMode = () => useContext(SellingModeContext);
