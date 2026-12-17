
import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import "../css/Dashboard.css";
import { supabase } from "../components/utils/supabaseClient";

const TARGET_ASSETS = 1000000000;

// Tháng 12/2026 còn 87 tháng.
// Tự giảm 1 tháng vào ngày đầu mỗi tháng.
const BASE_MONTHS_REMAINING = 87;
const BASE_MONTH = 12;
const BASE_YEAR = 2026;

const INCOME_CATEGORIES = [
  { key: "1. Chạy show" },
  { key: "2. Chạy taxi" },
  { key: "3. Việc ngoài" },
  { key: "4. Bonus taxi" },
  { key: "5. Streak" },
  { key: "6. Tips" },
];

const EXPENSE_CATEGORIES = [
  { key: "1. Ăn uống" },
  { key: "2. Đậu sạc" },
  { key: "3. Đậu gửi" },
  { key: "4. Rửa" },
  { key: "5. Phát sinh" },
  { key: "6. Nhập hàng" },
];

const SEGMENT_COLORS = [
  "#0ea5e9",
  "#f97316",
  "#8b5cf6",
  "#10b981",
  "#f43f5e",
  "#eab308",
  "#06b6d4",
  "#ec4899",
];

const getDateValue = (dateString) => {
  if (!dateString) return 0;

  const [day, month, year] = String(dateString).split("/").map(Number);

  if (!day || !month || !year) return 0;

  return new Date(year, month - 1, day).getTime();
};

const parseMoney = (value) => {
  if (typeof value === "number") {
    return value;
  }

  return (
    parseFloat(
      String(value || "")
        .replace(/\./g, "")
        .replace(/,/g, "")
        .replace(/[^\d.-]/g, ""),
    ) || 0
  );
};

const formatMoney = (value) => {
  return `${Math.abs(Number(value) || 0).toLocaleString("vi-VN")}`;
};

const getVietnamDate = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(new Date());

  const getPart = (type) => parts.find((part) => part.type === type)?.value;

  return {
    day: Number(getPart("day")),
    month: Number(getPart("month")),
    year: Number(getPart("year")),
  };
};

const getVietnamDateTime = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const getPart = (type) => parts.find((part) => part.type === type)?.value;

  return {
    day: Number(getPart("day")),
    month: Number(getPart("month")),
    year: Number(getPart("year")),
    hour: Number(getPart("hour")),
    minute: Number(getPart("minute")),
    second: Number(getPart("second")),
  };
};

const getDateFromString = (dateString) => {
  if (!dateString) return null;

  const [day, month, year] = String(dateString).split("/").map(Number);

  if (!day || !month || !year) return null;

  return new Date(year, month - 1, day);
};

const getDaysInMonth = (year, month) => {
  return new Date(year, month, 0).getDate();
};

const getMonthIndex = (year, month) => {
  return year * 12 + month;
};

export default function Dashboard() {
  const navigate = useNavigate();

  const [dailyData, setDailyData] = useState([]);
  const [totalBalanceData, setTotalBalanceData] = useState([]);
  const [dataLoaded, setDataLoaded] = useState(false);

  const [openIncome, setOpenIncome] = useState(false);
  const [openExpense, setOpenExpense] = useState(false);

  const [currentDate, setCurrentDate] = useState(getVietnamDate());

  const lockInProgress = useRef(false);

  const fetchDashboardData = async () => {
    try {
      const { data, error } = await supabase
        .from("finance_tables")
        .select("*");

      if (error) {
        throw error;
      }

      const dailyRaw =
        data?.find((item) => item.id === "daily_data")?.content || [];

      const balancesRaw =
        data?.find((item) => item.id === "total_balance_data")?.content || [];

      setDailyData(Array.isArray(dailyRaw) ? dailyRaw : []);
      setTotalBalanceData(Array.isArray(balancesRaw) ? balancesRaw : []);
      setDataLoaded(true);
    } catch (error) {
      console.error("Lỗi tải dữ liệu Dashboard:", error);
    }
  };

  useEffect(() => {
    fetchDashboardData();

    const handleRealtimeChange = () => {
      fetchDashboardData();
    };

    window.addEventListener("supabase-data-changed", handleRealtimeChange);

    const channel = supabase
      .channel("dashboard-finance-data")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "finance_tables",
        },
        () => {
          fetchDashboardData();
        },
      )
      .subscribe();

    return () => {
      window.removeEventListener(
        "supabase-data-changed",
        handleRealtimeChange,
      );

      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    const updateDate = () => {
      setCurrentDate(getVietnamDate());
    };

    updateDate();

    const timer = setInterval(updateDate, 30000);

    return () => clearInterval(timer);
  }, []);

  const { day: currentDay, month: currentMonth, year: currentYear } =
    currentDate;

  const currentMonthData = dailyData.filter((item) => {
    const date = getDateFromString(item.date);

    if (!date) return false;

    return (
      date.getFullYear() === currentYear &&
      date.getMonth() + 1 === currentMonth
    );
  });

  const getMonthlyTotal = (data, type) => {
    return data.reduce((total, item) => {
      const details =
        type === "income"
          ? item.incomeDetails || {}
          : item.expenseDetails || {};

      return (
        total +
        Object.entries(details).reduce((sum, [key, value]) => {
          if (key === "Ghi chú" || key === "note") {
            return sum;
          }

          return sum + parseMoney(value);
        }, 0)
      );
    }, 0);
  };

  const getCategoryTotals = (data, categories, type) => {
    return categories
      .map((category) => {
        const total = data.reduce((sum, item) => {
          const details =
            type === "income"
              ? item.incomeDetails || {}
              : item.expenseDetails || {};

          return sum + parseMoney(details[category.key]);
        }, 0);

        return {
          ...category,
          total,
        };
      })
      .filter((item) => item.total !== 0)
      .sort((a, b) => Math.abs(b.total) - Math.abs(a.total))
      .map((item, index) => ({
        ...item,
        color: SEGMENT_COLORS[index % SEGMENT_COLORS.length],
        displayLabel: `${index + 1}. ${item.key.replace(/^\d+\.\s*/, "")}`,
      }));
  };

  const incomeTotal = getMonthlyTotal(currentMonthData, "income");
  const expenseTotal = getMonthlyTotal(currentMonthData, "expense");

  const monthlySummary = incomeTotal - expenseTotal;

  const incomeDetails = getCategoryTotals(
    currentMonthData,
    INCOME_CATEGORIES,
    "income",
  );

  const expenseDetails = getCategoryTotals(
    currentMonthData,
    EXPENSE_CATEGORIES,
    "expense",
  );

  const latestBalanceRecord =
    totalBalanceData.length > 0
      ? [...totalBalanceData].sort(
          (a, b) => getDateValue(b.date) - getDateValue(a.date),
        )[0]
      : null;

  const totalBalance = latestBalanceRecord
    ? parseMoney(latestBalanceRecord.summe)
    : 0;

  // Số tiền còn thiếu để đạt mục tiêu tài sản 1 tỷ.
  const remainingAmount = TARGET_ASSETS - totalBalance;

  // Tháng 12/2026 = 87 tháng.
  // Ngày 01/01/2027 tự động còn 86 tháng.
  const elapsedMonths =
    getMonthIndex(currentYear, currentMonth) -
    getMonthIndex(BASE_YEAR, BASE_MONTH);

  const remainingMonths = Math.max(
    0,
    BASE_MONTHS_REMAINING - elapsedMonths,
  );

  // Làm tròn lên đến đơn vị đồng.
  const monthlyTarget =
    remainingMonths > 0
      ? Math.ceil(remainingAmount / remainingMonths)
      : 0;

  const renderSegments = (details) => {
    if (details.length === 0) {
      return <div className="dashboard-progress-segment-empty" />;
    }

    const totalMagnitude = details.reduce(
      (sum, item) => sum + Math.abs(item.total),
      0,
    );

    if (!totalMagnitude) {
      return <div className="dashboard-progress-segment-empty" />;
    }

    return details.map((item) => {
      const width = (Math.abs(item.total) / totalMagnitude) * 100;

      return (
        <div
          key={item.key}
          className="dashboard-progress-segment"
          style={{
            width: `${width}%`,
            backgroundColor: item.color,
          }}
        />
      );
    });
  };

  // Khóa sổ tháng trong khung 23:00:00 - 23:59:59
  // vào ngày cuối cùng của tháng theo giờ Việt Nam.
  useEffect(() => {
    if (!dataLoaded) return;

    const checkAndLockDashboardMonth = async () => {
      const now = getVietnamDateTime();

      const isLastDay =
        now.day === getDaysInMonth(now.year, now.month);

      const isLockWindow = now.hour === 23;

      if (!isLastDay || !isLockWindow) return;

      if (lockInProgress.current) return;

      lockInProgress.current = true;

      try {
        const monthKey = `${now.year}-${String(now.month).padStart(2, "0")}`;
        const monthLabel = `Tháng ${String(now.month).padStart(2, "0")}/${now.year}`;

        const { data: historyRow, error: readError } = await supabase
          .from("finance_tables")
          .select("content")
          .eq("id", "dashboard_data")
          .maybeSingle();

        if (readError) {
          throw readError;
        }

        const history = Array.isArray(historyRow?.content)
          ? historyRow.content
          : [];

        const alreadyLocked = history.some(
          (record) => record.monthKey === monthKey,
        );

        if (alreadyLocked) return;

        const snapshot = {
          monthKey,
          date: `${String(now.day).padStart(2, "0")}/${String(
            now.month,
          ).padStart(2, "0")}/${now.year}`,
          month: monthLabel,
          summary: monthlySummary,
          income: incomeTotal,
          expense: -Math.abs(expenseTotal),
        };

        const nextHistory = [...history, snapshot]
          .sort((a, b) => {
            const [yearA, monthA] = a.monthKey.split("-").map(Number);
            const [yearB, monthB] = b.monthKey.split("-").map(Number);

            return (
              getMonthIndex(yearB, monthB) -
              getMonthIndex(yearA, monthA)
            );
          })
          .slice(0, 13);

        const { error: saveError } = await supabase
          .from("finance_tables")
          .upsert(
            {
              id: "dashboard_data",
              content: nextHistory,
            },
            {
              onConflict: "id",
            },
          );

        if (saveError) {
          throw saveError;
        }

        console.log(`Đã khóa sổ Dashboard: ${monthLabel}`);
      } catch (error) {
        console.error("Lỗi khóa sổ Dashboard:", error);
      } finally {
        lockInProgress.current = false;
      }
    };

    checkAndLockDashboardMonth();

    const timer = setInterval(checkAndLockDashboardMonth, 30000);

    const handleFocus = () => {
      checkAndLockDashboardMonth();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        checkAndLockDashboardMonth();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
    };
  }, [
    dataLoaded,
    currentYear,
    currentMonth,
    incomeTotal,
    expenseTotal,
    monthlySummary,
  ]);

  return (
    <div className="dashboard-page">
      <div className="dashboard-header">
        <button
          type="button"
          className="dashboard-header-side dashboard-back-btn"
          onClick={() => navigate("/more")}
        >
          ◄
        </button>

        <div className="dashboard-header-title">Dashboard</div>

        <div className="dashboard-header-side" />
      </div>

      <div className="dashboard-content">
        <div className="dashboard-break-even-block">
          <div className="dashboard-break-even-title">HÒA VỐN</div>

          <div className="dashboard-break-even-row">
            <span>Số tiền còn lại</span>

            <span
              className={
                remainingAmount > 0
                  ? "dashboard-break-even-negative"
                  : "dashboard-break-even-positive"
              }
            >
              {remainingAmount > 0 ? "-" : "+"}
              {formatMoney(remainingAmount)}
            </span>
          </div>

          <div className="dashboard-break-even-row">
            <span>Thời gian còn lại (dự kiến):</span>

            <span>{remainingMonths.toLocaleString("vi-VN")} tháng</span>
          </div>

          <div className="dashboard-break-even-row">
            <span>Mục tiêu mỗi tháng:</span>

            <span
              className={
                monthlyTarget > 0
                  ? "dashboard-break-even-negative"
                  : "dashboard-break-even-positive"
              }
            >
              {monthlyTarget > 0 ? "-" : "+"}
              {formatMoney(monthlyTarget)}
            </span>
          </div>
        </div>

        <div className="dashboard-month-block">
          <div className="dashboard-month-title">
            THÁNG {String(currentMonth).padStart(2, "0")}/{currentYear}
          </div>

          <div className="dashboard-progress-block">
            <button
              type="button"
              className="dashboard-progress-button"
              onClick={() => setOpenIncome((prev) => !prev)}
            >
              <div className="dashboard-progress-label-row">
                <span>THU NHẬP</span>

                <span>+{formatMoney(incomeTotal)}</span>

                <span>
                  ({currentDay}/{getDaysInMonth(currentYear, currentMonth)})
                </span>
              </div>

              <div className="dashboard-progress-bar">
                {renderSegments(incomeDetails)}
              </div>
            </button>

            {openIncome && (
              <div className="dashboard-detail-list income-list">
                {incomeDetails.length === 0 ? (
                  <div className="dashboard-empty-detail">
                    Chưa có dữ liệu.
                  </div>
                ) : (
                  incomeDetails.map((item) => (
                    <div key={item.key} className="dashboard-detail-row">
                      <span>
                        <span
                          className="dashboard-detail-dot"
                          style={{
                            backgroundColor: item.color,
                          }}
                        />
                        {item.displayLabel}
                      </span>

                      <span>+{formatMoney(item.total)}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="dashboard-progress-block">
            <button
              type="button"
              className="dashboard-progress-button"
              onClick={() => setOpenExpense((prev) => !prev)}
            >
              <div className="dashboard-progress-label-row">
                <span>CHI PHÍ</span>

                <span>-{formatMoney(expenseTotal)}</span>

                <span>
                  ({currentDay}/{getDaysInMonth(currentYear, currentMonth)})
                </span>
              </div>

              <div className="dashboard-progress-bar">
                {renderSegments(expenseDetails)}
              </div>
            </button>

            {openExpense && (
              <div className="dashboard-detail-list expense-list">
                {expenseDetails.length === 0 ? (
                  <div className="dashboard-empty-detail">
                    Chưa có dữ liệu.
                  </div>
                ) : (
                  expenseDetails.map((item) => (
                    <div key={item.key} className="dashboard-detail-row">
                      <span>
                        <span
                          className="dashboard-detail-dot"
                          style={{
                            backgroundColor: item.color,
                          }}
                        />
                        {item.displayLabel}
                      </span>

                      <span>-{formatMoney(item.total)}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="dashboard-summary-row">
            <span>Tổng kết</span>

            <span
              className={
                monthlySummary < 0
                  ? "dashboard-summary-negative"
                  : "dashboard-summary-positive"
              }
            >
              {monthlySummary >= 0 ? "+" : "-"}
              {formatMoney(monthlySummary)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
