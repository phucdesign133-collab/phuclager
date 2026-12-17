import React, { useState } from "react";

import "../css/Grid.css";

import DailyIncomeExpensePopup from "./popup/DailyIncomeExpensePopup";

const DAILY_TARGET = 694000;

const cleanLabel = (str) =>
  String(str || "")
    .replace(/^\d+\.\s*/, "")
    .trim();

// Chuyển ngày DD/MM/YYYY thành Date.
const parseDate = (dateStr) => {
  const [d, m, y] = String(dateStr).split("/").map(Number);
  return new Date(y, m - 1, d);
};

// Chuẩn hóa ngày thành DD/MM/YYYY.
const formatDateKey = (date) => {
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");

  return `${d}/${m}/${date.getFullYear()}`;
};

// Chuyển dữ liệu tiền thành số nguyên.
const parseMoney = (value) => {
  return parseInt(String(value || "0").replace(/[^\d]/g, ""), 10) || 0;
};

// Tính thu nhập và chi phí thực tế trong ngày.
const calculateDailyNet = (item) => {
  const incomeDetails = item.incomeDetails || {};
  const expenseDetails = item.expenseDetails || {};

  const income = Object.entries(incomeDetails)
    .filter(([key]) => cleanLabel(key) !== "Ghi chú")
    .reduce((sum, [, value]) => sum + parseMoney(value), 0);

  const expense = Object.entries(expenseDetails)
    .filter(([key]) => cleanLabel(key) !== "Ghi chú")
    .reduce((sum, [, value]) => sum + parseMoney(value), 0);

  return income - expense;
};

// Tính lũy kế mục tiêu theo thứ tự ngày tăng dần.
const calculateCumulativeBalances = (data) => {
  const balances = new Map();

  if (!data.length) return balances;

  const validDates = data.map((item) => parseDate(item.date)).filter((date) => !Number.isNaN(date.getTime()));

  if (!validDates.length) return balances;

  // Gom dữ liệu theo ngày.
  const dailyMap = new Map();

  data.forEach((item) => {
    dailyMap.set(item.date, calculateDailyNet(item));
  });

  // Xác định ngày đầu và ngày cuối có dữ liệu.
  const earliest = new Date(Math.min(...validDates.map((date) => date.getTime())));

  const latest = new Date(Math.max(...validDates.map((date) => date.getTime())));

  // Bắt đầu tính từ ngày 1 của tháng đầu tiên.
  let currentDate = new Date(earliest.getFullYear(), earliest.getMonth(), 1);

  let previousBalance = 0;

  while (currentDate <= latest) {
    const dateKey = formatDateKey(currentDate);
    const isFirstDayOfMonth = currentDate.getDate() === 1;

    // Ngày 1 mỗi tháng: reset hoàn toàn về target mới.
    // Các ngày còn lại: cộng khoản thiếu từ ngày trước vào target mới.
    let openingBalance = -DAILY_TARGET;

    if (!isFirstDayOfMonth && previousBalance < 0) {
      openingBalance = previousBalance - DAILY_TARGET;
    }

    // Ngày không có dữ liệu mặc định thu nhập ròng bằng 0.
    const dailyNet = dailyMap.get(dateKey) ?? 0;

    // Thu nhập ròng dương giảm khoản thiếu.
    // Thu nhập ròng âm làm khoản thiếu tăng lên.
    let closingBalance = openingBalance + dailyNet;

    // Đạt hoặc vượt mục tiêu thì không chuyển phần dư.
    if (closingBalance >= 0) {
      closingBalance = 0;
    }

    balances.set(dateKey, closingBalance);

    // Lưu số dư cuối ngày để tính ngày tiếp theo.
    previousBalance = closingBalance;

    // Chuyển sang ngày kế tiếp.
    currentDate.setDate(currentDate.getDate() + 1);
  }

  return balances;
};

export default function DailyIncomeExpenseGrid({ rawData = [], onUpdateData }) {
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedItemData, setSelectedItemData] = useState(null);

  const handleOpenPopup = (item) => {
    setSelectedDate(item.date);
    setSelectedItemData(item);
    setIsPopupOpen(true);
  };

  const handleClosePopup = () => {
    setIsPopupOpen(false);
  };

  const handleSaveData = (updatedItem) => {
    if (onUpdateData) {
      onUpdateData(updatedItem);
    }
  };

  // Finance chịu trách nhiệm giữ tối đa 32 record.
  // Grid chỉ sắp xếp ngày mới nhất lên đầu.
  const sortedData = [...rawData].sort((a, b) => {
    return parseDate(b.date) - parseDate(a.date);
  });

  // Tính lũy kế độc lập với thứ tự hiển thị.
  const cumulativeBalances = calculateCumulativeBalances(rawData);

  const gridData = sortedData.map((item) => {
    const incomeDetails = item.incomeDetails || {};

    const incomeVal = Object.keys(incomeDetails)
      .filter((k) => cleanLabel(k) !== "Ghi chú")
      .reduce((sum, k) => sum + parseMoney(incomeDetails[k]), 0);

    const expenseDetails = item.expenseDetails || {};

    const expenseVal = Object.keys(expenseDetails)
      .filter((k) => cleanLabel(k) !== "Ghi chú")
      .reduce((sum, k) => sum + parseMoney(expenseDetails[k]), 0);

    const dailyNet = incomeVal - expenseVal;

    return {
      originalItem: item,
      dayOfWeek: item.dayOfWeek || "Thứ Hai",
      date: item.date,
      income: incomeVal.toLocaleString("vi-VN"),
      expense: expenseVal === 0 ? "0" : expenseVal.toLocaleString("vi-VN"),
      dailyNet,
      cumulativeBalance: cumulativeBalances.get(item.date) ?? -DAILY_TARGET,
      incomeDetails,
      expenseDetails,
    };
  });

  const ROW_ITEM_STYLE = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: "8px",
    margin: "3px 0",
    width: "100%",
  };

  const NOTE_BLOCK_STYLE = {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    margin: "4px 0",
    width: "100%",
    color: "#555",
  };

  const LIST_ITEMS_CONTAINER_STYLE = {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
    textAlign: "left",
    paddingLeft: "14px",
    marginTop: "2px",
    width: "100%",
    boxSizing: "border-box",
    wordBreak: "break-word",
    whiteSpace: "pre-wrap",
  };

  const extractNoteLines = (val, colorHex) => {
    if (!val) return [];

    return String(val)
      .split(/-x/i)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((text) => ({ text, colorHex }));
  };

  const renderCombinedNotes = (incomeDetails, expenseDetails) => {
    const incomeNoteRaw = Object.entries(incomeDetails || {}).find(([k]) => cleanLabel(k) === "Ghi chú")?.[1];

    const expenseNoteRaw = Object.entries(expenseDetails || {}).find(([k]) => cleanLabel(k) === "Ghi chú")?.[1];

    const allLines = [...extractNoteLines(incomeNoteRaw, "#28a745"), ...extractNoteLines(expenseNoteRaw, "#d9534f")];

    if (allLines.length === 0) return null;

    return (
      <div style={NOTE_BLOCK_STYLE}>
        <span
          style={{
            fontWeight: "500",
            textAlign: "left",
          }}
        >
          • Ghi chú:
        </span>

        <div style={LIST_ITEMS_CONTAINER_STYLE}>
          {allLines.map((line, idx) => (
            <div
              key={idx}
              style={{
                display: "flex",
                alignItems: "flex-start",
                width: "100%",
                color: line.colorHex,
              }}
            >
              <span
                style={{
                  marginRight: "4px",
                  flexShrink: 0,
                }}
              >
                -
              </span>

              <span
                style={{
                  wordBreak: "break-word",
                  whiteSpace: "pre-wrap",
                }}
              >
                {line.text}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderNormalDetail = (key, val, type, colorHex) => {
    const label = cleanLabel(key);
    const num = parseMoney(val);

    if (num === 0) return null;

    const formattedVal = type === "expense" ? `-${num.toLocaleString("vi-VN")}` : num.toLocaleString("vi-VN");

    return (
      <div
        key={key}
        style={{
          ...ROW_ITEM_STYLE,
          color: colorHex,
        }}
      >
        <span
          style={{
            textAlign: "left",
            flexShrink: 0,
          }}
        >
          • {label}:
        </span>

        <span
          style={{
            textAlign: "right",
            fontWeight: "500",
            whiteSpace: "nowrap",
            marginLeft: "auto",
          }}
        >
          {formattedVal}
        </span>
      </div>
    );
  };

  return (
    <div className="common-grid-container">
      {gridData.length === 0 ? (
        <div
          className="no-data-notice"
          style={{
            textAlign: "center",
            padding: "20px",
            color: "#666",
          }}
        >
          Chưa có dữ liệu cập nhật.
        </div>
      ) : (
        gridData.map((item, index) => (
          <div key={item.date || index} className="grid-card" onClick={() => handleOpenPopup(item.originalItem)} style={{ cursor: "pointer" }}>
            <div
              className="grid-header"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <span className="grid-date">
                {item.dayOfWeek}, {item.date}
              </span>

              {item.cumulativeBalance < 0 && (
                <span
                  style={{
                    color: "#d9534f",
                    fontWeight: "700",fontSize:"14px",
                    whiteSpace: "nowrap",
                    marginLeft: "auto",
                  }}
                >
                  (-{Math.abs(item.cumulativeBalance).toLocaleString("vi-VN")})
                </span>
              )}
            </div>

            <div className="grid-body">
              <div className="grid-row-inline">
                <div className="inline-group">
                  <span className="label">Thu vào:</span>

                  <span className="value text-success">+{item.income}</span>
                </div>

                <div className="inline-group">
                  <span className="label">Chi ra:</span>

                  <span className="value text-danger">-{item.expense}</span>
                </div>
              </div>

              <div
                className="grid-sub-details"
                style={{
                  fontSize: "13px",
                  marginTop: "8px",
                  borderTop: "1px dashed #eee",
                  paddingTop: "6px",
                }}
              >
                {Object.entries(item.incomeDetails || {}).map(([key, val]) => {
                  if (cleanLabel(key) === "Ghi chú") return null;

                  return renderNormalDetail(key, val, "income", "#28a745");
                })}

                {Object.entries(item.expenseDetails || {}).map(([key, val]) => {
                  if (cleanLabel(key) === "Ghi chú") return null;

                  return renderNormalDetail(key, val, "expense", "#d9534f");
                })}

                {renderCombinedNotes(item.incomeDetails, item.expenseDetails)}
              </div>

              <div
                className="grid-row total-row"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginTop: "8px",
                  borderTop: "1px solid #eee",
                  paddingTop: "6px",
                }}
              >
                <span className="label">Thu nhập trong ngày:</span>

                <span
                  className={`value total ${item.dailyNet < 0 ? "text-danger" : "text-success"}`}
                  style={{
                    color: item.dailyNet < 0 ? "#d9534f" : "#28a745",
                  }}
                >
                  <b>{item.dailyNet >= 0 ? `+${item.dailyNet.toLocaleString("vi-VN")}` : item.dailyNet.toLocaleString("vi-VN")}</b>
                </span>
              </div>
            </div>
          </div>
        ))
      )}

      <DailyIncomeExpensePopup
        isOpen={isPopupOpen}
        onClose={handleClosePopup}
        currentDate={selectedDate}
        lastSavedData={selectedItemData}
        onSave={handleSaveData}
      />
    </div>
  );
}
