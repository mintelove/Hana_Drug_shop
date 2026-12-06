import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "./AuthContext";
import { useSocket } from "../hooks/useSocket";

const SellingModeContext = createContext({
  sellingPriceMode: "manual",
  modeLoading: false,
  modeUpdatedAt: null,
  refreshSellingMode: async () => "manual",
  saveSellingPriceMode: async () => {}
});

export const SellingModeProvider = ({ children }) => {
  const { user } = useAuth();
  const [sellingPriceMode, setSellingPriceMode] = useState("manual");
  const [modeLoading, setModeLoading] = useState(false);
  const [modeUpdatedAt, setModeUpdatedAt] = useState(null);

  const refreshSellingMode = useCallback(async () => {
    if (!user) {
      setSellingPriceMode("manual");
      setModeUpdatedAt(null);
      return "manual";
    }
    try {
      setModeLoading(true);
      const res = await api.get("/settings/selling-price-mode");
      const mode = res.data?.sellingPriceMode === "fixed" ? "fixed" : "manual";
      setSellingPriceMode(mode);
      setModeUpdatedAt(res.data?.updatedAt || null);
      return mode;
    } catch {
      return "manual";
    } finally {
      setModeLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshSellingMode();
  }, [refreshSellingMode]);

  useSocket("stock:update", (payload) => {
    if (!user) return;
    if (payload?.type === "selling-mode-updated" && payload?.sellingPriceMode) {
      setSellingPriceMode(payload.sellingPriceMode === "fixed" ? "fixed" : "manual");
      setModeUpdatedAt(new Date().toISOString());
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

  const value = useMemo(
    () => ({
      sellingPriceMode,
      modeLoading,
      modeUpdatedAt,
      refreshSellingMode,
      saveSellingPriceMode
    }),
    [sellingPriceMode, modeLoading, modeUpdatedAt, refreshSellingMode, saveSellingPriceMode]
  );

  return (
    <SellingModeContext.Provider value={value}>
      {children}
    </SellingModeContext.Provider>
  );
};

export const useSellingMode = () => useContext(SellingModeContext);
