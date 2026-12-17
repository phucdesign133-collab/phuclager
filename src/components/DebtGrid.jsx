
import React, { useEffect, useState } from 'react';
import '../css/Grid.css';

const getVietnamNow = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date());

  const getPart = (type) => Number(parts.find((p) => p.type === type)?.value);

  return {
    day: getPart('day'),
    month: getPart('month'),
    year: getPart('year'),
  };
};

const parseDate = (value) => {
  if (!value) return null;

  const [day, month, year] = String(value).split('/').map(Number);

  if (!day || !month || !year) return null;

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return { day, month, year };
};

// Ngày nhận mặc định 1 tháng.
// Qua ngày kỷ niệm mới cộng thêm 1 tháng.
const calculateMonths = (datum, now) => {
  const start = parseDate(datum);

  if (!start) return 1;

  let months =
    (now.year - start.year) * 12 +
    (now.month - start.month);

  if (now.day > start.day) {
    months += 1;
  }

  return Math.max(1, months);
};

const getNumber = (value) => {
  if (typeof value === 'number') return value;

  return Number(String(value || '0').replace(/\./g, '')) || 0;
};

const getDebtInfo = (item, now) => {
  const originalAmount = getNumber(
    item.originalAmount !== undefined
      ? item.originalAmount
      : item.rawAmount !== undefined
        ? item.rawAmount
        : item.amount || item.principal
  );

  const currentAmount = getNumber(
    item.rawAmount !== undefined
      ? item.rawAmount
      : item.amount || item.principal
  );

  const months = calculateMonths(item.datum || item.ngayNhan, now);

  const interestBase = Math.max(originalAmount, currentAmount);
  const interest = Math.round(interestBase * 0.02 * months);

  return {
    originalAmount,
    currentAmount,
    months,
    interest,
  };
};

export default function DebtGrid({ rawData = [], onDelete, onEdit }) {
  const [now, setNow] = useState(getVietnamNow());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(getVietnamNow());
    }, 30000);

    return () => clearInterval(timer);
  }, []);

  const safeData = Array.isArray(rawData) ? rawData : [];

  const sortedData = [...safeData].sort((a, b) => {
    const dateA = a?.datum || a?.ngayNhan;
    const dateB = b?.datum || b?.ngayNhan;

    if (!dateA || !dateB) return 0;

    const [d1, m1, y1] = dateA.split('/').map(Number);
    const [d2, m2, y2] = dateB.split('/').map(Number);

    return new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1);
  });

  const debtInfos = sortedData.map((item) => getDebtInfo(item, now));

  const totalPrincipal = debtInfos.reduce(
    (sum, item) => sum + item.currentAmount,
    0
  );

  const totalInterest = debtInfos.reduce(
    (sum, item) => sum + item.interest,
    0
  );

  const totalDebtAmount = totalPrincipal + totalInterest;

  const capitalizeFirstLetter = (str) => {
    if (!str) return 'Chủ nợ';
    return str.charAt(0).toUpperCase() + str.slice(1);
  };

  const handleDelete = (id, e) => {
    e.stopPropagation();

    if (window.confirm('Bạn đã trả xong khoản nợ này và muốn xóa nó?')) {
      if (onDelete) onDelete(id);
    }
  };

  const handleEdit = (item, e) => {
    e.stopPropagation();
    if (onEdit) onEdit(item);
  };

  return (
    <div className="common-grid-container">
      <div className="grid-card total-debt-card" style={{ background: '#fcfcfc' }}>
        <div className="grid-body" style={{ padding: '4px 0' }}>
          <div className="grid-row" style={{ marginBottom: '6px' }}>
            <span className="label" style={{ fontWeight: 'bold', color: '#333' }}>
              Tổng khoản vay:
            </span>
            <span className="value" style={{ fontWeight: 'bold', color: '#333' }}>
              {sortedData.length}
            </span>
          </div>

          <div className="grid-row">
            <span className="label" style={{ fontWeight: 'bold', color: '#333' }}>
              Tổng tiền nợ (Gốc + Lãi):
            </span>
            <span
              className="value"
              style={{ fontWeight: 'bold', color: '#d9534f', fontSize: '16px' }}
            >
              {totalDebtAmount.toLocaleString('vi-VN')} đ
            </span>
          </div>
        </div>
      </div>

      {sortedData.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '30px', color: '#888' }}>
          Chưa có khoản vay nào.
        </div>
      ) : (
        sortedData.map((item, index) => {
          const info = debtInfos[index];

          const ngayNhanVal = item.datum || item.ngayNhan || '---';
          const dueDateVal = item.dueDate || item.ngayTra || '---';
          const creditorName = capitalizeFirstLetter(item.creditor);

          return (
            <div key={item.id || index} className="grid-card">
              <div
                className="grid-header"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  margin: 0,
                  paddingBottom: '8px',
                }}
              >
                <span className="grid-date" style={{ fontWeight: 'bold', color: '#333' }}>
                  {creditorName}
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={(e) => handleEdit(item, e)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '15px',
                      padding: '2px 6px',
                      color: '#3182ce',
                    }}
                    title="Chỉnh sửa khoản vay"
                  >
                    ✏️
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleDelete(item.id, e)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '15px',
                      padding: '2px 6px',
                    }}
                    title="Xóa khoản nợ này"
                  >
                    🗑️
                  </button>
                </div>
              </div>

              <div className="grid-body">
                <div className="grid-row">
                  <span className="label">Số tiền gốc:</span>
                  <span className="value amount">
                    {info.currentAmount.toLocaleString('vi-VN')} đ
                  </span>
                </div>

                <div className="grid-row">
                  <span className="label">Ngày nhận:</span>
                  <span className="value">{ngayNhanVal}</span>
                </div>

                <div className="grid-row">
                  <span className="label">Ngày trả (Đến hạn):</span>
                  <span className="value due-date">{dueDateVal}</span>
                </div>

                <div className="grid-row">
                  <span className="label">Lãi ({info.months} tháng):</span>
                  <span className="value interest">
                    {info.interest.toLocaleString('vi-VN')} đ
                  </span>
                </div>

                {item.note && (
                  <div className="grid-row note-row" style={{ marginTop: '6px' }}>
                    <span className="label">Ghi chú:</span>
                    <span className="value note-text">{item.note}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
