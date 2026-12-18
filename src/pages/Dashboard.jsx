import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import "../css/Dashboard.css";
import { supabase } from "../components/utils/supabaseClient";

const TARGET_ASSETS = 1000000000;

// Tháng 12/2026 còn 87 tháng.
const BASE_MONTHS_REMAINING = 87;
const BASE_MONTH = 12;
const BASE_YEAR = 2026;
const HISTORY_START_KEY = "2026-12";

const SEGMENT_COLORS = ["#0ea5e9", "#f97316", "#8b5cf6", "#10b981", "#f43f5e", "#eab308", "#06b6d4", "#ec4899"];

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

const getMonthKey = (year, month) => {
  return `${year}-${String(month).padStart(2, "0")}`;
};

const getMonthLabel = (year, month) => {
  return `Tháng ${String(month).padStart(2, "0")}/${year}`;
};

// Bỏ những trường không phải danh mục tiền.
const isIgnoredCategory = (key) => {
  const normalizedKey = String(key).trim().toLowerCase();

  return normalizedKey === "" || normalizedKey === "ghi chú" || normalizedKey === "note";
};

// Màu cố định theo tên danh mục.
const getCategoryColor = (key) => {
  let hash = 0;

  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }

  return SEGMENT_COLORS[hash % SEGMENT_COLORS.length];
};

// Chuẩn hóa dữ liệu lịch sử.
// Các bản ghi cũ không có trường locked được xem là đã khóa,
// vì phiên bản trước chỉ tạo bản ghi vào thời điểm khóa sổ.
const normalizeHistoryRecord = (record) => {
  const monthKey = String(record?.monthKey || "");

  if (!monthKey || monthKey < HISTORY_START_KEY) {
    return null;
  }

  const income = parseMoney(record.income);
  const expense = Math.abs(parseMoney(record.expense));

  return {
    monthKey,
    month: record.month || monthKey,
    income,
    expense,
    summary: record.summary !== undefined ? parseMoney(record.summary) : income - expense,
    locked: record.locked === undefined ? true : Boolean(record.locked),
  };
};

export default function Dashboard() {
  const navigate = useNavigate();

  const [dailyData, setDailyData] = useState([]);
  const [totalBalanceData, setTotalBalanceData] = useState([]);
  const [dashboardHistory, setDashboardHistory] = useState([]);
  const [dataLoaded, setDataLoaded] = useState(false);

  const [openIncome, setOpenIncome] = useState(false);
  const [openExpense, setOpenExpense] = useState(false);

  const [currentDate, setCurrentDate] = useState(getVietnamDate());

  // Xếp hàng các lần đồng bộ lịch sử để tránh ghi đè lẫn nhau.
  const historySyncQueue = useRef(Promise.resolve());

  // Đọc dữ liệu từ Supabase.
  const fetchDashboardData = async () => {
    try {
      const { data, error } = await supabase.from("finance_tables").select("*");

      if (error) {
        throw error;
      }

      const dailyRaw = data?.find((item) => item.id === "daily_data")?.content || [];

      const balancesRaw = data?.find((item) => item.id === "total_balance_data")?.content || [];

      const historyRaw = data?.find((item) => item.id === "dashboard_data")?.content || [];

      const normalizedHistory = Array.isArray(historyRaw)
        ? historyRaw
            .map(normalizeHistoryRecord)
            .filter(Boolean)
            .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
            .slice(0, 13)
        : [];

      setDailyData(Array.isArray(dailyRaw) ? dailyRaw : []);
      setTotalBalanceData(Array.isArray(balancesRaw) ? balancesRaw : []);
      setDashboardHistory(normalizedHistory);

      setDataLoaded(true);
    } catch (error) {
      console.error("Lỗi tải dữ liệu Dashboard:", error);
    }
  };

  // Tải dữ liệu và đồng bộ Realtime.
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
      window.removeEventListener("supabase-data-changed", handleRealtimeChange);

      supabase.removeChannel(channel);
    };
  }, []);

  // Cập nhật ngày theo múi giờ Việt Nam.
  useEffect(() => {
    const updateDate = () => {
      setCurrentDate(getVietnamDate());
    };

    updateDate();

    const timer = setInterval(updateDate, 30000);

    return () => clearInterval(timer);
  }, []);

  const { day: currentDay, month: currentMonth, year: currentYear } = currentDate;

  const currentMonthKey = getMonthKey(currentYear, currentMonth);

  // Lọc dữ liệu của tháng hiện tại.
  const currentMonthData = dailyData.filter((item) => {
    const date = getDateFromString(item.date);

    if (!date) return false;

    return date.getFullYear() === currentYear && date.getMonth() + 1 === currentMonth;
  });

  // Tự động lấy toàn bộ danh mục từ Daily.
  // Không khai báo trước tên danh mục.
  const getCategoryTotals = (data, type) => {
    const categoryMap = {};

    data.forEach((item) => {
      const details = type === "income" ? item.incomeDetails : item.expenseDetails;

      if (!details || typeof details !== "object" || Array.isArray(details)) {
        return;
      }

      Object.entries(details).forEach(([key, value]) => {
        if (isIgnoredCategory(key)) return;

        const displayName = String(key)
          .trim()
          .replace(/^\d+\.\s*/, "")
          .replace(/\s+/g, " ");

        if (!displayName) return;

        const normalizedKey = displayName.toLocaleLowerCase("vi");

        if (!categoryMap[normalizedKey]) {
          categoryMap[normalizedKey] = {
            key: displayName,
            total: 0,
          };
        }

        categoryMap[normalizedKey].total += parseMoney(value);
      });
    });

    return Object.values(categoryMap)
      .filter((item) => item.total !== 0)
      .map((item) => ({
        ...item,
        color: getCategoryColor(item.key),
      }))
      .sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
  };

  const incomeDetails = getCategoryTotals(currentMonthData, "income");

  const expenseDetails = getCategoryTotals(currentMonthData, "expense");

  // Tổng thu và chi được tính trực tiếp từ tất cả danh mục.
  const incomeTotal = incomeDetails.reduce((sum, item) => sum + item.total, 0);

  const expenseTotal = expenseDetails.reduce((sum, item) => sum + item.total, 0);

  const monthlySummary = incomeTotal - expenseTotal;

  // Lấy bản ghi tài sản mới nhất.
  const latestBalanceRecord =
    totalBalanceData.length > 0 ? [...totalBalanceData].sort((a, b) => getDateValue(b.date) - getDateValue(a.date))[0] : null;

  const totalBalance = latestBalanceRecord ? parseMoney(latestBalanceRecord.summe) : 0;

  // Số tiền còn lại để đạt mục tiêu tài sản 1 tỷ.
  const remainingAmount = TARGET_ASSETS - totalBalance;

  // Tháng 12/2026 = 87 tháng.
  const elapsedMonths = getMonthIndex(currentYear, currentMonth) - getMonthIndex(BASE_YEAR, BASE_MONTH);

  const remainingMonths = Math.max(0, BASE_MONTHS_REMAINING - elapsedMonths);

  const monthlyTarget = remainingMonths > 0 ? Math.ceil(remainingAmount / remainingMonths) : 0;

  const daysInCurrentMonth = getDaysInMonth(currentYear, currentMonth);

  const dailyTarget = daysInCurrentMonth > 0 ? Math.ceil(monthlyTarget / daysInCurrentMonth) : 0;

  // Render ProgressBar.
  const renderSegments = (details) => {
    if (details.length === 0) {
      return <div className="dashboard-progress-segment-empty" />;
    }

    const totalMagnitude = details.reduce((sum, item) => sum + Math.abs(item.total), 0);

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

  // Đồng bộ lịch sử tháng.
  // Chỉ cập nhật tháng hiện tại nếu bản ghi chưa khóa.
  // Không bao giờ tính lại tháng cũ từ Daily.
  const syncMonthlyHistory = (income, expense, summary) => {
    const syncTask = async () => {
      const now = getVietnamDateTime();

      const nowMonthKey = getMonthKey(now.year, now.month);

      // Chưa đến tháng 12/2026 thì không tạo lịch sử.
      if (nowMonthKey < HISTORY_START_KEY) {
        return;
      }

      const isLastDay = now.day === getDaysInMonth(now.year, now.month);

      const isLockWindow = isLastDay && now.hour === 23;

      try {
        // Đọc dữ liệu mới nhất trực tiếp từ Supabase.
        const { data: historyRow, error: readError } = await supabase
          .from("finance_tables")
          .select("content")
          .eq("id", "dashboard_data")
          .maybeSingle();

        if (readError) {
          throw readError;
        }

        const rawHistory = Array.isArray(historyRow?.content) ? historyRow.content : [];

        let history = rawHistory.map(normalizeHistoryRecord).filter(Boolean);

        // Nếu đã sang tháng mới mà tháng cũ chưa khóa,
        // chỉ khóa số liệu đã lưu trước đó.
        // Không lấy Daily để tính lại số liệu tháng cũ.
        history = history.map((record) => {
          if (record.monthKey < nowMonthKey && !record.locked) {
            return {
              ...record,
              locked: true,
            };
          }

          return record;
        });

        const currentRecordIndex = history.findIndex((record) => record.monthKey === nowMonthKey);

        const monthLabel = getMonthLabel(now.year, now.month);

        if (currentRecordIndex === -1) {
          // Chỉ tạo bản ghi cho tháng hiện tại.
          // Không tạo bù các tháng cũ đã thiếu.
          history.push({
            monthKey: nowMonthKey,
            month: monthLabel,
            income,
            expense: Math.abs(expense),
            summary,
            locked: isLockWindow,
          });
        } else {
          const currentRecord = history[currentRecordIndex];

          // Bản ghi đã khóa thì tuyệt đối không thay đổi.
          if (!currentRecord.locked) {
            history[currentRecordIndex] = {
              ...currentRecord,
              month: monthLabel,
              income,
              expense: Math.abs(expense),
              summary,
              locked: isLockWindow,
            };
          }
        }

        // Chỉ giữ lịch sử từ tháng 12/2026 trở đi.
        const nextHistory = history
          .filter((record) => record.monthKey >= HISTORY_START_KEY)
          .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
          .slice(0, 13);

        // Chỉ ghi khi dữ liệu thực sự thay đổi.
        // Tránh Realtime tự kích hoạt vòng lặp ghi liên tục.
        const currentContent = JSON.stringify(rawHistory);
        const nextContent = JSON.stringify(nextHistory);

        if (currentContent !== nextContent) {
          const { error: saveError } = await supabase.from("finance_tables").upsert(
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

          console.log(`Đã cập nhật lịch sử Dashboard: ${monthLabel}`);
        }

        setDashboardHistory(nextHistory);
      } catch (error) {
        console.error("Lỗi đồng bộ lịch sử Dashboard:", error);
      }
    };

    // Xếp hàng để tránh nhiều lần cập nhật chạy đồng thời.
    historySyncQueue.current = historySyncQueue.current.then(syncTask).catch((error) => {
      console.error("Lỗi hàng đợi lịch sử Dashboard:", error);
    });

    return historySyncQueue.current;
  };

  // Tạo và cập nhật lịch sử trong tháng.
  // Kiểm tra mỗi 30 giây để tự khóa lúc 23:00 ngày cuối tháng.
  useEffect(() => {
    if (!dataLoaded) return;

    if (currentMonthKey < HISTORY_START_KEY) return;

    const sync = () => {
      syncMonthlyHistory(incomeTotal, expenseTotal, monthlySummary);
    };

    sync();

    const timer = setInterval(sync, 30000);

    const handleFocus = () => {
      sync();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        sync();
      }
    };

    window.addEventListener("focus", handleFocus);

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(timer);

      window.removeEventListener("focus", handleFocus);

      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [dataLoaded, currentMonthKey, incomeTotal, expenseTotal, monthlySummary]);

  return (
    <div className="dashboard-page">
      <div className="dashboard-header">
        <button type="button" className="dashboard-header-side dashboard-back-btn" onClick={() => navigate("/more")}>
          ◄
        </button>

        <div className="dashboard-header-title">Dashboard</div>

        <div className="dashboard-header-side" />
      </div>

      <div className="dashboard-content">
        {/* HÒA VỐN */}
        <div className="dashboard-break-even-block">
          <div className="dashboard-break-even-title">HÒA VỐN</div>

          <div className="dashboard-break-even-row">
            <span>Số tiền còn lại</span>

            <span className={remainingAmount > 0 ? "dashboard-break-even-negative" : "dashboard-break-even-positive"}>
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

            <span className={monthlyTarget > 0 ? "dashboard-break-even-negative" : "dashboard-break-even-positive"}>
              {monthlyTarget > 0 ? "-" : "+"}
              {formatMoney(monthlyTarget)}
            </span>
          </div>

          <div className="dashboard-break-even-row">
            <span>Mục tiêu mỗi ngày:</span>

            <span className={dailyTarget > 0 ? "dashboard-break-even-negative" : "dashboard-break-even-positive"}>
              {dailyTarget > 0 ? "-" : "+"}
              {formatMoney(dailyTarget)}
            </span>
          </div>
        </div>

        {/* THÁNG HIỆN TẠI */}
        <div className="dashboard-month-block">
          <div className="dashboard-month-title">
            THÁNG {String(currentMonth).padStart(2, "0")}/{currentYear}
          </div>

          {/* THU NHẬP */}
          <div className="dashboard-progress-block">
            <button type="button" className="dashboard-progress-button" onClick={() => setOpenIncome((prev) => !prev)}>
              <div className="dashboard-progress-label-row">
                <span>THU NHẬP</span>

                <span>+{formatMoney(incomeTotal)}</span>

                <span>
                  ({currentDay}/{getDaysInMonth(currentYear, currentMonth)})
                </span>
              </div>

              <div className="dashboard-progress-bar">{renderSegments(incomeDetails)}</div>
            </button>

            {openIncome && (
              <div className="dashboard-detail-list income-list">
                {incomeDetails.length === 0 ? (
                  <div className="dashboard-empty-detail">Chưa có dữ liệu.</div>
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
                        {item.key}
                      </span>

                      <span>+{formatMoney(item.total)}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* CHI PHÍ */}
          <div className="dashboard-progress-block">
            <button type="button" className="dashboard-progress-button" onClick={() => setOpenExpense((prev) => !prev)}>
              <div className="dashboard-progress-label-row">
                <span>CHI PHÍ</span>

                <span>-{formatMoney(expenseTotal)}</span>

                <span>
                  ({currentDay}/{getDaysInMonth(currentYear, currentMonth)})
                </span>
              </div>

              <div className="dashboard-progress-bar">{renderSegments(expenseDetails)}</div>
            </button>

            {openExpense && (
              <div className="dashboard-detail-list expense-list">
                {expenseDetails.length === 0 ? (
                  <div className="dashboard-empty-detail">Chưa có dữ liệu.</div>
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
                        {item.key}
                      </span>

                      <span>-{formatMoney(item.total)}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* TỔNG KẾT THÁNG HIỆN TẠI */}
          <div className="dashboard-summary-row">
            <span>Tổng kết</span>

            <span className={monthlySummary < 0 ? "dashboard-summary-negative" : "dashboard-summary-positive"}>
              {monthlySummary >= 0 ? "+" : "-"}
              {formatMoney(monthlySummary)}
            </span>
          </div>
        </div>

        {/* TỔNG KẾT MỖI THÁNG */}
        {dashboardHistory.length > 0 && (
          <div
            className="dashboard-history-block"
            style={{
              background: "#ffffff",
              border: "1px solid #e5e7eb",
              borderRadius: "16px",
              padding: "8px 16px",
              marginTop: "16px",
              marginBottom: "16px",
              boxSizing: "border-box",
              boxShadow: "0 1px 3px rgba(0, 0, 0, 0.04)",
            }}
          >
            <div
              style={{
                fontSize: "13px",
                fontWeight: 700,
                color: "#555",
                padding: "8px 0 10px",
                borderBottom: "1px solid #eeeeee",
              }}
            >
              LỊCH SỬ DÒNG TIỀN
            </div>

            {dashboardHistory
              .filter((record) => record.monthKey >= HISTORY_START_KEY)
              .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
              .map((record) => (
                <div
                  key={record.monthKey}
                  style={{
                    padding: "12px 0",
                    borderBottom: "1px dashed #e5e7eb",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      marginBottom: "7px",
                      fontSize: "14px",
                      fontWeight: 700,
                      color: "#444",
                    }}
                  >
                    <span>{record.month}</span>

                    <span
                      style={{
                        color: record.summary < 0 ? "#d9534f" : "#28a745",
                        textAlign: "right",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {record.summary >= 0 ? "+" : "-"}
                      {formatMoney(record.summary)}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      fontSize: "13px",
                      fontWeight: 600,
                    }}
                  >
                    <span style={{ color: "#28a745" }}>Thu: {formatMoney(record.income)}</span>

                    <span style={{ color: "#d9534f" }}>Chi: {formatMoney(record.expense)}</span>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
