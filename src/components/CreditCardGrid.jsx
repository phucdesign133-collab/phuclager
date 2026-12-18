import React from "react";
import "../css/Grid.css";
import { getCurrentDateFormatted } from "./utils/utils";
import { EditIcon, TrashIcon } from "./Icons";

export default function CreditCardGrid({ selectedCard, rawData, allCardsData = {}, onEdit, onDelete }) {
  const currentDate = getCurrentDateFormatted();

  // Tính tổng tất toán của từng thẻ và xếp hạng tăng dần.
  const priorityCards = Object.entries(allCardsData || {})
    .filter(([cardId, card]) => card && typeof card === "object")
    .map(([cardId, card]) => {
      const limit = Number(card.limit || 0);
      const available = Number(card.available || 0);

      const debt = limit - available;
      const settlementFee = Math.max(0, Math.round(debt * 0.08));
      const totalSettlement = debt + settlementFee;

      return {
        cardId,
        debt,
        settlementFee,
        totalSettlement,
      };
    })
    .filter((card) => Number.isFinite(card.totalSettlement))
    .sort((a, b) => {
      if (a.totalSettlement !== b.totalSettlement) {
        return a.totalSettlement - b.totalSettlement;
      }

      return a.cardId.localeCompare(b.cardId);
    })
    ;

  // Xác định thứ hạng của thẻ đang chọn.
  const priorityIndex = priorityCards.findIndex((card) => card.cardId === selectedCard);

  const priorityRank = priorityIndex >= 0 ? priorityIndex + 1 : null;

  const calculateDaysLeft = (dueDate) => {
    if (!dueDate) return 0;

    const [year, month, day] = dueDate.split("-").map(Number);

    if (!year || !month || !day) return 0;

    const now = new Date();

    const todayUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

    const dueUTC = Date.UTC(year, month - 1, day);

    return Math.max(0, Math.ceil((dueUTC - todayUTC) / (1000 * 60 * 60 * 24)));
  };

  const daysLeft = calculateDaysLeft(rawData?.dueDate);
  const cardName = rawData?.name || selectedCard;

  const handleEditClick = () => {
    if (onEdit) {
      onEdit(selectedCard, rawData);
    }
  };

  const handleDeleteClick = () => {
    const confirmDelete = window.confirm(`Bạn có chắc chắn muốn xóa dữ liệu của thẻ ${cardName} không?`);

    if (confirmDelete && onDelete) {
      onDelete(selectedCard);
    }
  };

  if (!rawData) {
    return (
      <div
        className="grid-no-data"
        style={{
          padding: "20px",
          textAlign: "center",
          background: "#fff",
          borderRadius: "12px",
          marginTop: "10px",
        }}
      >
        Chưa có dữ liệu cho thẻ {cardName}. Bấm "Cập nhật" để thêm mới.
      </div>
    );
  }

  const statement = Number(rawData.statement || 0);
  const installment = Number(rawData.installment || 0);

  const limit = Number(rawData.limit || 0);
  const available = Number(rawData.available || 0);

  const debt = limit - available;
  const settlementFee = Math.max(0, Math.round(debt * 0.08));
  const totalSettlement = debt + settlementFee;

  return (
    <div className="grid-container">
      <div className="grid-card-box">
        
<div
  className="grid-header"
  style={{
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  }}
>
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: "10px",
      flexWrap: "wrap",
    }}
  >
    <span className="grid-date">{currentDate}</span>

    {priorityRank && (
      <span
        style={{
          fontSize: "12px",
          fontWeight: "700",
          color: priorityRank === 1 ? "#d69e2e" : "#3182ce",
          whiteSpace: "nowrap",
        }}
      >
        {priorityRank === 1
          ? "⭐ Ưu tiên tất toán #1"
          : `Ưu tiên tất toán #${priorityRank}`}
      </span>
    )}
  </div>

  <div className="grid-actions" style={{ display: "flex", gap: "8px" }}>
    <button
      type="button"
      onClick={handleEditClick}
      title="Chỉnh sửa thông tin"
      style={{
        background: "transparent",
        border: "none",
        cursor: "pointer",
        color: "#3182ce",
        fontSize: "14px",
      }}
    >
      <EditIcon />
    </button>

    <button
      type="button"
      onClick={handleDeleteClick}
      title="Xóa dữ liệu thẻ"
      style={{
        background: "transparent",
        border: "none",
        cursor: "pointer",
        color: "#e53e3e",
        fontSize: "14px",
      }}
    >
      <TrashIcon />
    </button>
  </div>
</div>


        <div className="grid-content-list">
          {/* Thứ hạng ưu tiên tất toán */}
          

          <div className="info-row">
            <span className="info-label">Hạn mức thẻ:</span>
            <span className="info-value">{limit.toLocaleString("vi-VN")}</span>
          </div>

          <div className="info-row">
            <span className="info-label">Khả dụng thực tế:</span>
            <span
              className="info-value"
              style={{
                color: available < 0 ? "#e53e3e" : "#38a169",
                fontWeight: "600",
              }}
            >
              {available.toLocaleString("vi-VN")}
            </span>
          </div>

          <div className="info-row">
            <span className="info-label">Dư nợ:</span>
            <span className="info-value" style={{ color: "#e53e3e", fontWeight: "600" }}>
              {debt.toLocaleString("vi-VN")}
            </span>
          </div>

          

          {/* Tổng số tiền cần để tất toán */}
          <div
            className="info-row"
            style={{
              fontWeight: "700",
              paddingTop: "5px",
              paddingBottom: "5px",
            }}
          >
            <span className="info-label">Tổng tất toán:</span>
            <span
              className="info-value"
              style={{
                color: "#e53e3e",
                fontWeight: "700",
              }}
            >
              {totalSettlement.toLocaleString("vi-VN")}
            </span>
          </div>

          {statement > 0 && (
            <>
              <div className="info-row">
                <span className="info-label">Sao kê tháng hiện tại:</span>
                <span className="info-value">{statement.toLocaleString("vi-VN")}</span>
              </div>

              <div className="info-row">
                <span className="info-label">Trạng thái sao kê:</span>
                <span className={`info-value ${rawData.statementStatus === "XONG" ? "text-green" : "text-red"}`}>
                  {rawData.statementStatus || "Chưa xong"}
                </span>
              </div>

              <div className="info-row">
                <span className="info-label">Phí đáo:</span>
                <span className="info-value">{Number(rawData.fee || 0).toLocaleString("vi-VN")}</span>
              </div>

              <div className="info-row">
                <span className="info-label">Số ngày còn lại:</span>
                <span className="info-value text-orange">{daysLeft} ngày</span>
              </div>
            </>
          )}

          <div className="info-row">
            <span className="info-label">Số rút:</span>
            <span className="info-value" style={{ color: "#3182ce", fontWeight: "600" }}>
              {Number(rawData.withdrawal || 0).toLocaleString("vi-VN")}
            </span>
          </div>

          <div className="info-row">
            <span className="info-label">Phí rút:</span>
            <span className="info-value text-red">{Number(rawData.withdrawalFee || 0).toLocaleString("vi-VN")}</span>
          </div>

          {installment > 0 && (
            <div className="info-row">
              <span className="info-label">Trả góp:</span>
              <span className="info-value">{installment.toLocaleString("vi-VN")}</span>
            </div>
          )}

          {rawData.note && (
            <div className="info-row note-row">
              <span className="info-label italic">Ghi chú:</span>
              <span className="info-value italic text-gray">{rawData.note}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
