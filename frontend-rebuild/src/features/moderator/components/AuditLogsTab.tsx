import React, { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw, Search } from 'lucide-react';
import { moderatorApi } from '../moderatorApi';
import type { AuditLogFilter, ModerationAuditLogItem } from '../types';

export interface AuditLogsTabProps {
  onPreviewImage?: (imageUrl: string, title?: string) => void;
  onRefreshMetrics?: () => void;
}

export function AuditLogsTab({ onRefreshMetrics }: AuditLogsTabProps) {
  const [logs, setLogs] = useState<ModerationAuditLogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [auditTargetFilter, setAuditTargetFilter] = useState('');
  const [auditModFilter, setAuditModFilter] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');

  const fetchAuditLogs = useCallback(async () => {
    setLoading(true);
    try {
      const filter: AuditLogFilter = {
        targetType: auditTargetFilter || undefined,
        moderatorId: auditModFilter ? parseInt(auditModFilter, 10) : undefined,
      };
      const data = await moderatorApi.getAuditLogs(filter);
      setLogs(data);
    } catch (err) {
      console.warn('[AuditLogsTab] Failed to fetch audit logs:', err);
    } finally {
      setLoading(false);
    }
  }, [auditTargetFilter, auditModFilter]);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  // Client-side filtering
  const filteredLogs = logs.filter((log) => {
    if (auditTargetFilter && log.targetType !== auditTargetFilter) return false;
    if (auditModFilter && String(log.moderatorId) !== auditModFilter) return false;
    if (searchKeyword.trim()) {
      const q = searchKeyword.trim().toLowerCase();
      return (
        log.actionType.toLowerCase().includes(q) ||
        (log.reason && log.reason.toLowerCase().includes(q)) ||
        (log.targetName && log.targetName.toLowerCase().includes(q)) ||
        (log.moderatorName && log.moderatorName.toLowerCase().includes(q)) ||
        String(log.targetId).includes(q)
      );
    }
    return true;
  });

  return (
    <section data-testid="audit-panel" className="tab-panel">
      {/* Panel Header */}
      <div className="panel-header">
        <div className="panel-title-area">
          <h2>Nhật ký kiểm toán thao tác kiểm duyệt (Audit Logs)</h2>
          <p>
            Ghi nhận và tra cứu toàn bộ lịch sử các tác vụ của Kiểm duyệt viên nhằm bảo đảm tính minh bạch và giám sát nội bộ.
          </p>
        </div>
        <button
          type="button"
          className="btn-sm"
          onClick={() => {
            fetchAuditLogs();
            onRefreshMetrics?.();
          }}
          disabled={loading}
          title="Tải lại nhật ký kiểm toán"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{loading ? 'Đang tải...' : 'Làm mới'}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <select
          data-testid="audit-target-filter"
          value={auditTargetFilter}
          onChange={(e) => setAuditTargetFilter(e.target.value)}
          aria-label="Lọc theo loại đối tượng tác động"
        >
          <option value="">Tất cả đối tượng</option>
          <option value="LISTING">Tin đăng (LISTING)</option>
          <option value="STUDENT_VERIFICATION">Xác thực sinh viên (STUDENT_VERIFICATION)</option>
          <option value="REPORT">Báo cáo vi phạm (REPORT)</option>
          <option value="TRANSACTION">Giao dịch (TRANSACTION)</option>
          <option value="KEYWORD">Từ khóa cấm (KEYWORD)</option>
          <option value="USER">Người dùng (USER)</option>
        </select>

        <input
          data-testid="audit-mod-filter"
          type="text"
          placeholder="Lọc theo Moderator ID..."
          value={auditModFilter}
          onChange={(e) => setAuditModFilter(e.target.value)}
          aria-label="Lọc theo ID kiểm duyệt viên"
          style={{ maxWidth: '180px' }}
        />

        <input
          data-testid="audit-search-input"
          type="text"
          placeholder="Tìm theo hành động, lý do, tên đối tượng..."
          value={searchKeyword}
          onChange={(e) => setSearchKeyword(e.target.value)}
          aria-label="Tìm kiếm nhật ký kiểm toán"
        />
      </div>

      {/* Audit Log Table or Empty State */}
      {filteredLogs.length === 0 ? (
        <div data-testid="empty-audit-logs" role="status" className="empty-state">
          <History size={36} aria-hidden="true" />
          <h3>Không có nhật ký kiểm toán nào</h3>
          <p>Không tìm thấy bản ghi kiểm toán nào phù hợp với điều kiện tìm kiếm.</p>
        </div>
      ) : (
        <div className="data-table-container">
          <table data-testid="audit-log-table" className="data-table">
            <thead>
              <tr>
                <th>Hành động</th>
                <th>Đối tượng</th>
                <th>Kiểm duyệt viên</th>
                <th>Ghi chú / Lý do</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((item) => (
                <tr key={item.id} data-testid={`audit-row-${item.id}`}>
                  <td>
                    <span className="badge" style={{ fontWeight: 600, fontSize: '11.5px' }}>
                      {item.actionType}
                    </span>
                  </td>

                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <strong style={{ fontSize: '13px' }}>
                        {item.targetType} #{item.targetId}
                      </strong>
                      {item.targetName && (
                        <div className="text-muted" style={{ fontSize: '12px' }}>
                          {item.targetName}
                        </div>
                      )}
                    </div>
                  </td>

                  <td>
                    <div style={{ fontSize: '13px' }}>
                      <strong>#{item.moderatorId}</strong>
                      <span style={{ color: 'var(--adm-text-secondary)', marginLeft: 4 }}>
                        ({item.moderatorName || 'Moderator'})
                      </span>
                    </div>
                  </td>

                  <td>
                    <div style={{ fontSize: '13px', color: item.reason ? 'inherit' : 'var(--adm-text-muted)' }}>
                      {item.reason || '-'}
                    </div>
                  </td>

                  <td>
                    <div style={{ fontSize: '12.5px', color: 'var(--adm-text-secondary)', whiteSpace: 'nowrap' }}>
                      {new Date(item.createdAt).toLocaleString('vi-VN')}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default AuditLogsTab;
