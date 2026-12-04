import React, { useState, useMemo } from 'react';
import { Search, Calendar, Filter, Clock, CheckCircle2, FileText, User } from 'lucide-react';
import type { AttendanceRecord, StaffRole } from '../types';
import { formatVietnamTimeDate } from '../calendarUtils';

export interface AttendanceHistoryTableProps {
  records?: AttendanceRecord[];
}

export const AttendanceHistoryTable: React.FC<AttendanceHistoryTableProps> = ({ records = [] }) => {
  const [filterDate, setFilterDate] = useState<string>('');
  const [filterRole, setFilterRole] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedRecordForNotes, setSelectedRecordForNotes] = useState<AttendanceRecord | null>(null);

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      if (filterDate && r.date !== filterDate) {
        return false;
      }
      if (filterRole !== 'ALL' && r.staffRole !== filterRole) {
        return false;
      }
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchName = r.staffName.toLowerCase().includes(query);
        const matchSlot = r.slotName.toLowerCase().includes(query);
        const matchDutyNotes = (r.dutyNotes || '').toLowerCase().includes(query);
        const matchHandover = (r.handoverNotes || '').toLowerCase().includes(query);
        if (!matchName && !matchSlot && !matchDutyNotes && !matchHandover) {
          return false;
        }
      }
      return true;
    });
  }, [records, filterDate, filterRole, searchTerm]);

  const formatDateTime = (isoStr: string | null) => {
    if (!isoStr) return '--';
    return formatVietnamTimeDate(isoStr);
  };

  const formatDuration = (mins: number | null) => {
    if (mins === null || mins === undefined) return 'Đang trực';
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hours > 0) {
      return `${mins} phút (${hours}h${remMins > 0 ? ` ${remMins}m` : ''})`;
    }
    return `${mins} phút`;
  };

  if (records.length === 0) {
    return (
      <div className="attendance-history-card" data-testid="attendance-history-section">
        <div
          className="p-8 text-center text-slate-500 attendance-empty-state"
          data-testid="attendance-empty-state"
        >
          <p className="text-base font-medium">Chưa có dữ liệu điểm danh nào trong hệ thống. Không tìm thấy biên bản điểm danh nào.</p>
          <p className="text-xs text-slate-400 mt-1">Các lượt điểm danh vào ca và ra ca sẽ được lưu và hiển thị tại đây.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="attendance-history-card" data-testid="attendance-history-section">
      <div className="attendance-filters">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <Search size={16} className="text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo tên nhân sự, ca trực, ghi chú..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full"
            data-testid="attendance-search-input"
          />
        </div>

        <div className="flex items-center gap-2">
          <Calendar size={16} className="text-slate-400" />
          <input
            type="date"
            value={filterDate}
            onChange={e => setFilterDate(e.target.value)}
            title="Lọc theo ngày"
            data-testid="attendance-date-filter"
          />
          {filterDate && (
            <button
              type="button"
              className="text-xs text-blue-600 underline"
              onClick={() => setFilterDate('')}
              data-testid="attendance-clear-date"
            >
              Xóa ngày
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Filter size={16} className="text-slate-400" />
          <select
            value={filterRole}
            onChange={e => setFilterRole(e.target.value)}
            data-testid="attendance-role-filter"
          >
            <option value="ALL">Tất cả vai trò</option>
            <option value="ADMIN">ADMIN</option>
            <option value="MODERATOR">MODERATOR</option>
          </select>
        </div>
      </div>

      <div className="attendance-table-wrap">
        <table className="attendance-table" data-testid="attendance-table">
          <thead>
            <tr>
              <th>Ngày</th>
              <th>Ca trực</th>
              <th>Nhân sự</th>
              <th>Giờ vào ca</th>
              <th>Giờ ra ca</th>
              <th>Thời lượng</th>
              <th>Trạng thái</th>
              <th>Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={8} className="attendance-empty-state" data-testid="attendance-empty-state">
                  Chưa có dữ liệu điểm danh nào phù hợp với bộ lọc. Không tìm thấy biên bản điểm danh nào.
                </td>
              </tr>
            ) : (
              filteredRecords.map(r => (
                <tr key={r.id} data-testid={`attendance-row-${r.id}`}>
                  <td className="font-semibold whitespace-nowrap">{r.date}</td>
                  <td className="whitespace-nowrap">{r.slotName}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900">{r.staffName}</span>
                      <span className={`role-tag ${r.staffRole.toLowerCase()}`}>{r.staffRole}</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap text-slate-600">{formatDateTime(r.checkInTime)}</td>
                  <td className="whitespace-nowrap text-slate-600">{formatDateTime(r.checkOutTime)}</td>
                  <td className="whitespace-nowrap font-medium text-slate-700">
                    {formatDuration(r.durationMinutes)}
                  </td>
                  <td>
                    {r.status === 'ON_DUTY' ? (
                      <span className="shift-status-pill status-on_duty text-xs">Đang trực</span>
                    ) : (
                      <span className="shift-status-pill status-completed text-xs">Hoàn thành</span>
                    )}
                  </td>
                  <td>
                    {(r.dutyNotes || r.handoverNotes) ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                        onClick={() => setSelectedRecordForNotes(r)}
                        data-testid={`btn-view-notes-${r.id}`}
                      >
                        <FileText size={12} />
                        <span>Xem ({[r.dutyNotes && 'vào ca', r.handoverNotes && 'bàn giao'].filter(Boolean).join(', ')})</span>
                      </button>
                    ) : (
                      <span className="text-slate-400 text-xs">Không có</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Notes Detail Modal */}
      {selectedRecordForNotes && (
        <div
          className="shift-modal-scrim"
          data-testid="attendance-notes-modal"
          role="dialog"
          aria-modal="true"
        >
          <div className="shift-modal">
            <div className="shift-modal-header">
              <h3>
                <FileText size={18} className="text-blue-600" />
                <span>Ghi chú ca trực ({selectedRecordForNotes.date} - {selectedRecordForNotes.slotName})</span>
              </h3>
              <button
                type="button"
                className="shift-modal-close"
                onClick={() => setSelectedRecordForNotes(null)}
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>
            <div className="shift-modal-body">
              <div className="modal-info-panel">
                <div className="modal-info-row">
                  <span className="modal-info-label">Nhân sự:</span>
                  <span className="modal-info-val">
                    {selectedRecordForNotes.staffName} ({selectedRecordForNotes.staffRole})
                  </span>
                </div>
                <div className="modal-info-row">
                  <span className="modal-info-label">Thời gian:</span>
                  <span className="modal-info-val">
                    {formatDateTime(selectedRecordForNotes.checkInTime)} → {formatDateTime(selectedRecordForNotes.checkOutTime)}
                  </span>
                </div>
              </div>

              {selectedRecordForNotes.dutyNotes && (
                <div className="shift-modal-field">
                  <label>Ghi chú đầu ca (Check-in):</label>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700">
                    {selectedRecordForNotes.dutyNotes}
                  </div>
                </div>
              )}

              {selectedRecordForNotes.handoverNotes && (
                <div className="shift-modal-field">
                  <label>Ghi chú bàn giao (Check-out):</label>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700">
                    {selectedRecordForNotes.handoverNotes}
                  </div>
                </div>
              )}
            </div>
            <div className="shift-modal-footer">
              <button
                type="button"
                className="modal-btn modal-btn-primary"
                onClick={() => setSelectedRecordForNotes(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
