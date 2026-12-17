
import React, { useState, useEffect } from 'react';
import '../../css/Popup.css';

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

const calculateMonths = (datum) => {
  if (!datum) return 1;

  const [day, month, year] = datum.split('/').map(Number);

  if (!day || !month || !year) return 1;

  const startDate = new Date(year, month - 1, day);

  if (
    startDate.getFullYear() !== year ||
    startDate.getMonth() !== month - 1 ||
    startDate.getDate() !== day
  ) {
    return 1;
  }

  const now = getVietnamNow();

  let months =
    (now.year - year) * 12 +
    (now.month - month);

  if (now.day > day) {
    months += 1;
  }

  return Math.max(1, months);
};

const parseAmount = (value) => {
  return Number(String(value || '').replace(/\./g, '')) || 0;
};

const formatAmount = (value) => {
  return value ? Number(value).toLocaleString('vi-VN') : '';
};

export default function DebtPopup({
  isOpen,
  onClose,
  onSave,
  editingDebt,
}) {
  const [creditor, setCreditor] = useState('');
  const [amount, setAmount] = useState('');
  const [datum, setDatum] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');

  const [calculatedMonths, setCalculatedMonths] = useState(1);
  const [calculatedInterest, setCalculatedInterest] = useState(0);
  const [loading, setLoading] = useState(false);

  const isEditing = Boolean(editingDebt);

  useEffect(() => {
    if (!isOpen) return;

    if (editingDebt) {
      const currentAmount =
        editingDebt.rawAmount !== undefined
          ? editingDebt.rawAmount
          : editingDebt.amount || editingDebt.principal;

      setCreditor(editingDebt.creditor || '');
      setAmount(formatAmount(parseAmount(currentAmount)));
      setDatum(editingDebt.datum || editingDebt.ngayNhan || '');
      setDueDate(editingDebt.dueDate || editingDebt.ngayTra || '');
      setNote(editingDebt.note || '');
    } else {
      setCreditor('');
      setAmount('');
      setDatum('');
      setDueDate('');
      setNote('');
    }
  }, [isOpen, editingDebt]);

  useEffect(() => {
    const months = calculateMonths(datum);
    const currentAmount = parseAmount(amount);

    const originalAmount = editingDebt
      ? Number(
          editingDebt.originalAmount !== undefined
            ? editingDebt.originalAmount
            : editingDebt.rawAmount !== undefined
              ? editingDebt.rawAmount
              : editingDebt.amount || 0
        )
      : currentAmount;

    const interestBase = Math.max(originalAmount, currentAmount);
    const interest = Math.round(interestBase * 0.02 * months);

    setCalculatedMonths(months);
    setCalculatedInterest(interest);
  }, [datum, amount, editingDebt]);

  const handleAmountChange = (e) => {
    const rawVal = e.target.value.replace(/\D/g, '');

    if (!rawVal) {
      setAmount('');
      return;
    }

    setAmount(Number(rawVal).toLocaleString('vi-VN'));
  };

  const handleDateChange = (value, setter) => {
    const cleaned = value.replace(/\D/g, '').slice(0, 8);
    let formatted = cleaned;

    if (cleaned.length >= 5) {
      formatted = `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}/${cleaned.slice(4)}`;
    } else if (cleaned.length >= 3) {
      formatted = `${cleaned.slice(0, 2)}/${cleaned.slice(2)}`;
    }

    setter(formatted);
  };

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!amount || !datum || loading) return;

    const rawAmount = parseAmount(amount);

    if (rawAmount <= 0) return;

    const finalCreditor = creditor.trim() || 'Dad';

    const originalAmount = editingDebt
      ? Number(
          editingDebt.originalAmount !== undefined
            ? editingDebt.originalAmount
            : editingDebt.rawAmount !== undefined
              ? editingDebt.rawAmount
              : editingDebt.amount || 0
        )
      : rawAmount;

    const newDebtItem = {
      ...(editingDebt || {}),
      id: editingDebt?.id || Date.now(),
      creditor: finalCreditor,
      datum,
      originalAmount,
      rawAmount,
      amount: rawAmount.toLocaleString('vi-VN'),
      months: `${calculatedMonths} tháng`,
      rawInterest: calculatedInterest,
      interest: calculatedInterest.toLocaleString('vi-VN'),
      dueDate,
      note,
    };

    setLoading(true);

    try {
      await onSave(newDebtItem);
      onClose();
    } catch (error) {
      console.error('Lỗi lưu khoản vay:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="debt-popup-overlay">
      <div className="debt-popup-container">
        <div className="debt-popup-header">
          <h3 className="debt-popup-title">
            {isEditing ? 'Chỉnh sửa khoản vay' : 'Cập nhật khoản vay'}
          </h3>

          <button
            type="button"
            className="debt-popup-close"
            onClick={onClose}
          >
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="debt-popup-form">
          <div className="debt-popup-field">
            <label>1. Chủ nợ</label>
            <input
              type="text"
              autoComplete="off"
              name="creditor_input"
              placeholder="Nhập tên chủ nợ"
              value={creditor}
              onChange={(e) => setCreditor(e.target.value)}
              required
            />
          </div>

          <div className="debt-popup-field">
            <label>2. Số tiền gốc {isEditing ? 'hiện tại' : ''}</label>
            <input
              type="text"
              autoComplete="off"
              name="amount_input"
              placeholder="Nhập số tiền..."
              value={amount}
              onChange={handleAmountChange}
              required
            />
          </div>

          <div className="debt-popup-field">
            <label>3. Ngày nhận</label>
            <input
              type="text"
              autoComplete="off"
              name="datum_input"
              placeholder="VD: 08/05/2026"
              value={datum}
              onChange={(e) => handleDateChange(e.target.value, setDatum)}
              required
            />
          </div>

          <div className="debt-popup-field">
            <label>4. Đến hạn</label>
            <input
              type="text"
              autoComplete="off"
              name="duedate_input"
              placeholder="VD: 08/11/2026"
              value={dueDate}
              onChange={(e) => handleDateChange(e.target.value, setDueDate)}
            />
          </div>

          <div className="debt-popup-field">
            <label>
              5. Lãi:
              <span className="highlight-val">
                {' '}{calculatedInterest.toLocaleString('vi-VN')} đ
              </span>
            </label>
          </div>

          <div className="debt-popup-field">
            <label>
              6. Số tháng tính lãi:
              <span className="highlight-val">
                {' '}{calculatedMonths} tháng
              </span>
            </label>
          </div>

          <div className="debt-popup-field">
            <label>7. Ghi chú</label>
            <input
              type="text"
              autoComplete="off"
              name="note_input"
              placeholder="Nhập ghi chú (nếu có)..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="debt-popup-submit-btn"
            disabled={loading}
          >
            {loading
              ? 'Đang đồng bộ...'
              : isEditing
                ? 'Lưu chỉnh sửa'
                : 'Cập nhật'}
          </button>
        </form>
      </div>
    </div>
  );
}
