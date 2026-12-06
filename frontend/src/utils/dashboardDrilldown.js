import { formatLocalDate } from "./datePeriods";

export const DASHBOARD_KPI_META = {
  daily_sales: {
    title: "Daily Sales Transactions",
    description: "All active completed sales transactions for the selected reporting date.",
    summaryLabel: "Reconciled Sales Total"
  },
  weekly_sales: {
    title: "Weekly Income Transactions",
    description: "Active completed sales transactions contributing to this weekly revenue figure.",
    summaryLabel: "Weekly Sales Total"
  },
  total_sales: {
    title: "Total Sales Revenue Records",
    description: "Active completed sales transactions included in the Total Sales KPI.",
    summaryLabel: "Total Sales Revenue"
  },
  daily_transactions: {
    title: "Completed Sales Orders",
    description: "Individual active sales orders counted toward the Total Transactions KPI.",
    summaryLabel: "Orders Total"
  },
  daily_profit: {
    title: "Today's Profit Breakdown",
    description: "Per-transaction net profit details generated for the selected daily reporting period.",
    summaryLabel: "Daily Net Profit"
  },
  weekly_profit: {
    title: "Weekly Profit Breakdown",
    description: "Net profit records and margins calculated across the current reporting week.",
    summaryLabel: "Weekly Net Profit"
  },
  total_profit: {
    title: "Total Profit Breakdown",
    description: "Detailed net business profit calculated across active sales using cost and selling price rules.",
    summaryLabel: "Total Net Profit"
  },
  total_drugs: {
    title: "Registered Drugs & Stock",
    description: "Complete catalog of registered medicines and available physical inventory units.",
    summaryLabel: "Registered Drugs"
  },
  low_stock: {
    title: "Low-Stock Medicines",
    description: "Medicines currently below their configured minimum restock threshold.",
    summaryLabel: "Low-Stock Items"
  },
  critical_stock: {
    title: "Critical Stock Medicines",
    description: "Urgent inventory items with only 1 or 0 units remaining in stock.",
    summaryLabel: "Critical Items"
  }
};

/**
 * Matches analyticsService.js & DashboardPage Monday-start week calculation.
 */
export const getMondayWeekBounds = () => {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const start = new Date(now);
  start.setDate(now.getDate() + diff);
  start.setHours(0, 0, 0, 0);
  return {
    startDate: formatLocalDate(start),
    endDate: formatLocalDate(now)
  };
};

/**
 * Builds destination URL preserving dashboard date filters or applying the KPI's exact reporting period.
 */
export const buildKpiDestination = ({
  kpi,
  activeFilter = "none",
  singleDate = "",
  rangeFrom = "",
  rangeTo = ""
}) => {
  const params = new URLSearchParams();
  params.set("from", "dashboard");
  params.set("kpi", kpi);

  const todayStr = formatLocalDate(new Date());
  const applyDashboardDateFilter = () => {
    if (activeFilter === "single" && singleDate) {
      params.set("period", "custom");
      params.set("date", singleDate);
      return true;
    }
    if (activeFilter === "range" && (rangeFrom || rangeTo)) {
      params.set("period", "custom");
      if (rangeFrom) params.set("startDate", rangeFrom);
      if (rangeTo) params.set("endDate", rangeTo);
      return true;
    }
    return false;
  };

  if (["daily_sales", "weekly_sales", "total_sales", "daily_transactions"].includes(kpi)) {
    params.set("vatFilter", "all");
    params.set("activeOnly", "true");

    if (!applyDashboardDateFilter()) {
      if (kpi === "daily_sales" || kpi === "daily_transactions") {
        params.set("period", "today");
        params.set("date", todayStr);
      } else if (kpi === "weekly_sales") {
        const week = getMondayWeekBounds();
        params.set("period", "custom");
        params.set("startDate", week.startDate);
        params.set("endDate", week.endDate);
      } else {
        params.set("period", "all");
      }
    }
    return `/sales?${params.toString()}`;
  }

  if (["daily_profit", "weekly_profit", "total_profit"].includes(kpi)) {
    params.set("vatFilter", "all");

    if (!applyDashboardDateFilter()) {
      if (kpi === "daily_profit") {
        params.set("period", "today");
        params.set("date", todayStr);
      } else if (kpi === "weekly_profit") {
        const week = getMondayWeekBounds();
        params.set("period", "custom");
        params.set("startDate", week.startDate);
        params.set("endDate", week.endDate);
      } else {
        params.set("period", "all");
      }
    }
    return `/purchases?${params.toString()}`;
  }

  if (kpi === "total_drugs") {
    params.set("stock", "all");
    return `/products?${params.toString()}`;
  }

  if (kpi === "low_stock") {
    params.set("stock", "low_all");
    return `/products?${params.toString()}`;
  }

  if (kpi === "critical_stock") {
    params.set("stock", "critical");
    return `/products?${params.toString()}`;
  }

  return "/";
};

export const formatAppliedPeriodLabel = ({ dateFilter, startDate, endDate, fallback = "All Time" }) => {
  if (dateFilter) return `Date: ${dateFilter}`;
  if (startDate && endDate) return `${startDate} to ${endDate}`;
  if (startDate) return `From ${startDate}`;
  if (endDate) return `Up to ${endDate}`;
  return fallback;
};
