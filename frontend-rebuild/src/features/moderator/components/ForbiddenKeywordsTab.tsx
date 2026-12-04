import React, { useCallback, useEffect, useState } from 'react';
import { Ban, Check, Edit2, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { moderatorApi } from '../moderatorApi';
import {
  KEYWORD_SEVERITY_LABELS,
  type CheckTextResult,
  type ForbiddenKeywordItem,
  type KeywordSeverity,
} from '../types';

export interface ForbiddenKeywordsTabProps {
  onPreviewImage?: (imageUrl: string, title?: string) => void;
  onRefreshMetrics?: () => void;
}

export function ForbiddenKeywordsTab({ onRefreshMetrics }: ForbiddenKeywordsTabProps) {
  const [keywords, setKeywords] = useState<ForbiddenKeywordItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [keywordSearch, setKeywordSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Modal State
  const [isKeywordModalOpen, setIsKeywordModalOpen] = useState(false);
  const [editingKeyword, setEditingKeyword] = useState<ForbiddenKeywordItem | null>(null);
  const [newKeyword, setNewKeyword] = useState('');
  const [newKeywordCategory, setNewKeywordCategory] = useState('Hàng cấm');
  const [newKeywordSeverity, setNewKeywordSeverity] = useState<KeywordSeverity>('AUTO_REJECT');
  const [newKeywordActive, setNewKeywordActive] = useState(true);
  const [keywordError, setKeywordError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Live Text Filter Test Bench State
  const [testBenchInput, setTestBenchInput] = useState('');
  const [testBenchResult, setTestBenchResult] = useState<CheckTextResult | null>(null);
  const [isTestingBench, setIsTestingBench] = useState(false);

  const fetchKeywords = useCallback(async () => {
    setLoading(true);
    try {
      const data = await moderatorApi.getForbiddenKeywords();
      setKeywords(data);
    } catch (err) {
      console.warn('[ForbiddenKeywordsTab] Failed to fetch keywords:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKeywords();
  }, [fetchKeywords]);

  // Modal Escape key handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isKeywordModalOpen) {
        setIsKeywordModalOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isKeywordModalOpen]);

  const handleOpenAdd = () => {
    setEditingKeyword(null);
    setNewKeyword('');
    setNewKeywordCategory('Hàng cấm');
    setNewKeywordSeverity('AUTO_REJECT');
    setNewKeywordActive(true);
    setKeywordError('');
    setIsKeywordModalOpen(true);
  };

  const handleOpenEdit = (item: ForbiddenKeywordItem) => {
    setEditingKeyword(item);
    setNewKeyword(item.keyword);
    setNewKeywordCategory(item.category || 'Hàng cấm');
    setNewKeywordSeverity(item.severity);
    setNewKeywordActive(item.isActive);
    setKeywordError('');
    setIsKeywordModalOpen(true);
  };

  const handleSaveKeyword = async () => {
    const trimmed = newKeyword.trim().toLowerCase();
    if (!trimmed) return;

    // Check duplicate if adding or editing into an existing keyword
    const exists = keywords.some(
      (k) => k.keyword.toLowerCase() === trimmed && (!editingKeyword || k.id !== editingKeyword.id)
    );
    if (exists) {
      setKeywordError(`Từ khóa cấm "${trimmed}" đã tồn tại trong danh mục.`);
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingKeyword) {
        const updated = await moderatorApi.updateForbiddenKeyword(editingKeyword.id, {
          keyword: trimmed,
          category: newKeywordCategory,
          severity: newKeywordSeverity,
          isActive: newKeywordActive,
        });
        setKeywords((prev) => prev.map((k) => (k.id === editingKeyword.id ? updated : k)));
      } else {
        const created = await moderatorApi.createForbiddenKeyword({
          keyword: trimmed,
          category: newKeywordCategory,
          severity: newKeywordSeverity,
          isActive: newKeywordActive,
        });
        setKeywords((prev) => [created, ...prev]);
      }

      setIsKeywordModalOpen(false);
      setNewKeyword('');
      setKeywordError('');
      onRefreshMetrics?.();
    } catch (err) {
      console.warn('[ForbiddenKeywordsTab] Save keyword failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteKeyword = async (id: number) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await moderatorApi.deleteForbiddenKeyword(id);
      setKeywords((prev) => prev.filter((k) => k.id !== id));
      onRefreshMetrics?.();
    } catch (err) {
      console.warn('[ForbiddenKeywordsTab] Delete keyword failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRunTestBench = async () => {
    const trimmed = testBenchInput.trim();
    if (!trimmed) {
      setTestBenchResult(null);
      return;
    }
    setIsTestingBench(true);
    try {
      const res = await moderatorApi.checkText(trimmed);
      setTestBenchResult(res);
    } catch (err) {
      console.warn('[ForbiddenKeywordsTab] Test bench failed:', err);
    } finally {
      setIsTestingBench(false);
    }
  };

  // Filter keywords
  const filteredKeywords = keywords.filter((k) => {
    if (categoryFilter !== 'ALL' && k.category !== categoryFilter) return false;
    if (keywordSearch.trim()) {
      const q = keywordSearch.trim().toLowerCase();
      return (
        k.keyword.toLowerCase().includes(q) ||
        (k.category && k.category.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // Extract categories for filter dropdown
  const uniqueCategories = Array.from(
    new Set(keywords.map((k) => k.category).filter(Boolean))
  ) as string[];

  return (
    <section data-testid="keywords-panel" className="tab-panel">
      {/* Panel Header */}
      <div className="panel-header">
        <div className="panel-title-area">
          <h2>Quản lý từ khóa cấm (Forbidden Keywords)</h2>
          <p>
            Cấu hình từ điển từ khóa cấm phục vụ công cụ kiểm duyệt tự động tin đăng và bài đăng sinh viên.
          </p>
        </div>
        <button
          type="button"
          className="btn-sm"
          onClick={fetchKeywords}
          disabled={loading}
          title="Tải lại danh sách từ khóa cấm"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{loading ? 'Đang tải...' : 'Làm mới'}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <input
          data-testid="keyword-search-input"
          type="text"
          placeholder="Tìm kiếm từ khóa..."
          value={keywordSearch}
          onChange={(e) => setKeywordSearch(e.target.value)}
          aria-label="Tìm kiếm từ khóa cấm"
        />

        {uniqueCategories.length > 0 && (
          <select
            data-testid="keyword-category-filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Lọc theo danh mục từ khóa"
          >
            <option value="ALL">Tất cả danh mục</option>
            {uniqueCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          data-testid="add-keyword-btn"
          className="button primary btn-sm"
          onClick={handleOpenAdd}
        >
          <Plus size={14} aria-hidden="true" />
          <span>Thêm từ khóa cấm</span>
        </button>
      </div>

      {/* Keywords Table */}
      {filteredKeywords.length === 0 ? (
        <div data-testid="empty-keywords" role="status" className="empty-state">
          <Ban size={36} aria-hidden="true" />
          <h3>Không tìm thấy từ khóa nào</h3>
          <p>Không có từ khóa nào khớp với từ khóa tìm kiếm "{keywordSearch}".</p>
        </div>
      ) : (
        <div className="data-table-container">
          <table data-testid="keywords-table" className="data-table">
            <thead>
              <tr>
                <th>Từ khóa</th>
                <th>Danh mục</th>
                <th>Mức độ chế tài</th>
                <th>Kích hoạt</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredKeywords.map((item) => (
                <tr key={item.id} data-testid={`keyword-row-${item.id}`}>
                  <td>
                    <strong style={{ color: 'var(--adm-text-primary)' }}>{item.keyword}</strong>
                  </td>

                  <td>{item.category || 'Mặc định'}</td>

                  <td>
                    <span
                      className={`badge severity-${item.severity.toLowerCase()} status-pill ${
                        item.severity === 'AUTO_REJECT' ? 'danger' : 'warning'
                      }`}
                    >
                      {KEYWORD_SEVERITY_LABELS[item.severity] || item.severity}
                    </span>
                  </td>

                  <td>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: item.isActive ? 'var(--adm-success)' : 'var(--adm-text-muted)',
                      }}
                    >
                      {item.isActive ? 'Bật' : 'Tắt'}
                    </span>
                  </td>

                  <td>
                    <div className="action-btn-group">
                      <button
                        type="button"
                        data-testid={`edit-keyword-btn-${item.id}`}
                        className="btn-sm"
                        onClick={() => handleOpenEdit(item)}
                        title="Chỉnh sửa từ khóa"
                      >
                        <Edit2 size={13} aria-hidden="true" />
                        <span>Sửa</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`delete-keyword-btn-${item.id}`}
                        className="button danger text-sm btn-sm danger"
                        disabled={isSubmitting}
                        onClick={() => handleDeleteKeyword(item.id)}
                        title="Xóa từ khóa khỏi danh mục"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Live Text Filter Test Bench */}
      <div
        data-testid="keyword-test-bench"
        className="test-bench-card"
        style={{
          marginTop: '32px',
          padding: '20px',
          backgroundColor: 'var(--adm-surface-raised)',
          borderRadius: 'var(--adm-radius-lg)',
          border: '1px solid var(--adm-border)',
        }}
      >
        <h3 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 8px 0', color: 'var(--adm-text-primary)' }}>
          Công cụ kiểm thử từ khóa trực tiếp (Live Test Bench)
        </h3>
        <p style={{ fontSize: '13px', color: 'var(--adm-text-secondary)', margin: '0 0 14px 0' }}>
          Nhập văn bản mẫu (tiêu đề, nội dung mô tả sản phẩm hoặc tin nhắn) để kiểm tra tức thì xem có vi phạm từ khóa cấm hay không.
        </p>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <input
            data-testid="test-bench-input"
            type="text"
            placeholder="Nhập đoạn văn bản để kiểm tra vi phạm từ khóa..."
            value={testBenchInput}
            onChange={(e) => setTestBenchInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleRunTestBench()}
            style={{
              flex: 1,
              height: '38px',
              padding: '0 12px',
              fontSize: '13.5px',
              border: '1px solid var(--adm-border)',
              borderRadius: 'var(--adm-radius-md)',
              backgroundColor: 'var(--adm-surface)',
            }}
          />
          <button
            type="button"
            data-testid="test-bench-check-btn"
            className="button primary btn-sm"
            disabled={isTestingBench || !testBenchInput.trim()}
            onClick={handleRunTestBench}
          >
            <span>{isTestingBench ? 'Đang kiểm tra...' : 'Kiểm tra'}</span>
          </button>
        </div>

        {testBenchResult && (
          <div
            data-testid="test-bench-result"
            className="test-bench-result"
            style={{
              marginTop: '14px',
              padding: '12px 16px',
              borderRadius: 'var(--adm-radius-md)',
              border: `1px solid ${testBenchResult.clean ? 'var(--adm-success-border)' : 'var(--adm-danger-border)'}`,
              backgroundColor: testBenchResult.clean ? 'var(--adm-success-subtle)' : 'var(--adm-danger-subtle)',
              fontSize: '13.5px',
            }}
          >
            {testBenchResult.clean ? (
              <p className="text-success" style={{ color: 'var(--adm-success)', margin: 0, fontWeight: 600 }}>
                Văn bản hợp lệ, không chứa từ khóa vi phạm.
              </p>
            ) : (
              <div className="text-danger" style={{ color: 'var(--adm-danger)' }}>
                <p style={{ margin: '0 0 4px 0', fontWeight: 600 }}>
                  Phát hiện từ khóa cấm: {testBenchResult.flaggedKeywords.join(', ')}
                </p>
                <p style={{ margin: '0 0 4px 0', fontSize: '13px' }}>
                  Mức độ chế tài: {testBenchResult.severity}
                </p>
                <p style={{ margin: 0, fontSize: '12.5px', opacity: 0.9 }}>
                  {testBenchResult.suggestedAction}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Keyword Modal */}
      {isKeywordModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingKeyword ? 'Chỉnh sửa từ khóa cấm' : 'Thêm từ khóa cấm mới'}
          data-testid="keyword-modal"
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsKeywordModalOpen(false);
          }}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h3>{editingKeyword ? 'Chỉnh sửa từ khóa cấm' : 'Thêm từ khóa cấm mới'}</h3>
              <button
                type="button"
                className="close-btn"
                onClick={() => setIsKeywordModalOpen(false)}
                aria-label="Đóng cửa sổ"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: 4 }}>
                  Từ khóa:
                </label>
                <input
                  data-testid="keyword-input"
                  type="text"
                  placeholder="Ví dụ: vape, ma túy, đề thi trái phép..."
                  value={newKeyword}
                  onChange={(e) => {
                    setNewKeyword(e.target.value);
                    setKeywordError('');
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid var(--adm-border)',
                    borderRadius: 'var(--adm-radius-md)',
                    fontSize: '13.5px',
                  }}
                />
              </div>

              {keywordError && (
                <p className="text-danger" style={{ color: 'var(--adm-danger)', fontSize: '13px', margin: 0 }}>
                  {keywordError}
                </p>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: 4 }}>
                  Danh mục:
                </label>
                <select
                  data-testid="keyword-category-select"
                  value={newKeywordCategory}
                  onChange={(e) => setNewKeywordCategory(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid var(--adm-border)',
                    borderRadius: 'var(--adm-radius-md)',
                    fontSize: '13.5px',
                    backgroundColor: 'var(--adm-surface)',
                  }}
                >
                  <option value="Hàng cấm">Hàng cấm</option>
                  <option value="Lừa đảo">Lừa đảo</option>
                  <option value="Thô tục">Thô tục</option>
                  <option value="Gian lận học tập">Gian lận học tập</option>
                  <option value="Khác">Khác</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: 4 }}>
                  Mức độ chế tài:
                </label>
                <select
                  data-testid="keyword-severity-select"
                  value={newKeywordSeverity}
                  onChange={(e) => setNewKeywordSeverity(e.target.value as KeywordSeverity)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid var(--adm-border)',
                    borderRadius: 'var(--adm-radius-md)',
                    fontSize: '13.5px',
                    backgroundColor: 'var(--adm-surface)',
                  }}
                >
                  <option value="AUTO_REJECT">Tự động từ chối tin (Auto Reject)</option>
                  <option value="FLAG_FOR_REVIEW">Gắn cờ chờ kiểm duyệt (Flag for Review)</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '13.5px', cursor: 'pointer' }}>
                  <input
                    data-testid="keyword-active-checkbox"
                    type="checkbox"
                    checked={newKeywordActive}
                    onChange={(e) => setNewKeywordActive(e.target.checked)}
                  />
                  <span>Kích hoạt áp dụng ngay</span>
                </label>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="button btn-sm"
                onClick={() => setIsKeywordModalOpen(false)}
                disabled={isSubmitting}
              >
                Hủy
              </button>

              <button
                type="button"
                data-testid="save-keyword-btn"
                className="button primary btn-sm"
                disabled={!newKeyword.trim() || isSubmitting}
                onClick={handleSaveKeyword}
              >
                {isSubmitting ? 'Đang lưu...' : 'Lưu từ khóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default ForbiddenKeywordsTab;
