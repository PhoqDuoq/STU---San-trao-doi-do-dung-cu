import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ListingModerationTab } from './ListingModerationTab';
import { StudentVerificationTab } from './StudentVerificationTab';
import { DisputeResolutionTab } from './DisputeResolutionTab';
import { ReportManagementTab } from './ReportManagementTab';
import { ForbiddenKeywordsTab } from './ForbiddenKeywordsTab';
import { AuditLogsTab } from './AuditLogsTab';
import { resetMockData, setForceMockFallback } from '../moderatorApi';

describe('Milestone M4: 6 Domain Functional Tabs Direct Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setForceMockFallback(true);
    resetMockData();
  });

  it('ListingModerationTab renders listings, triggers zoom preview and approves/rejects with note', async () => {
    const onPreviewImage = vi.fn();
    const onRefreshMetrics = vi.fn();

    render(
      <ListingModerationTab
        onPreviewImage={onPreviewImage}
        onRefreshMetrics={onRefreshMetrics}
      />
    );

    // Initial load displays listings
    await waitFor(() => {
      expect(screen.getByTestId('listings-panel')).toBeInTheDocument();
      expect(screen.getByTestId('listing-table')).toBeInTheDocument();
    });

    // Inspect image thumbnail
    const inspectBtn = screen.getByTestId('inspect-image-101');
    fireEvent.click(inspectBtn);
    expect(onPreviewImage).toHaveBeenCalled();

    // Approve listing 101
    const approveBtn = screen.getByTestId('approve-listing-btn-101');
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(onRefreshMetrics).toHaveBeenCalled();
    });

    // Reject listing 102
    const rejectBtn = screen.getByTestId('reject-listing-btn-102');
    fireEvent.click(rejectBtn);

    expect(screen.getByTestId('reject-listing-modal')).toBeInTheDocument();
    const reasonInput = screen.getByTestId('reject-reason-input');
    fireEvent.change(reasonInput, { target: { value: 'Hình chụp không rõ tem chống giả' } });

    const confirmRejectBtn = screen.getByTestId('confirm-reject-btn');
    fireEvent.click(confirmRejectBtn);

    await waitFor(() => {
      expect(screen.queryByTestId('reject-listing-modal')).not.toBeInTheDocument();
      expect(onRefreshMetrics).toHaveBeenCalledTimes(2);
    });
  });

  it('StudentVerificationTab renders student verification cards, zooms card, and reviews', async () => {
    const onPreviewImage = vi.fn();
    const onRefreshMetrics = vi.fn();

    render(
      <StudentVerificationTab
        onPreviewImage={onPreviewImage}
        onRefreshMetrics={onRefreshMetrics}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('students-panel')).toBeInTheDocument();
      expect(screen.getByTestId('student-table')).toBeInTheDocument();
    });

    // Inspect student card
    const zoomCardBtn = screen.getByTestId('zoom-card-btn-201');
    fireEvent.click(zoomCardBtn);
    expect(onPreviewImage).toHaveBeenCalled();

    // Approve student 201
    const approveBtn = screen.getByTestId('approve-student-btn-201');
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(onRefreshMetrics).toHaveBeenCalled();
    });

    // Reject student 202
    const rejectBtn = screen.getByTestId('reject-student-btn-202');
    fireEvent.click(rejectBtn);

    expect(screen.getByTestId('reject-student-modal')).toBeInTheDocument();
    const reasonInput = screen.getByTestId('student-reject-reason-input');
    fireEvent.change(reasonInput, { target: { value: 'Ảnh thẻ mờ không thấy rõ MSSV' } });

    const confirmRejectBtn = screen.getByTestId('confirm-reject-student-btn');
    fireEvent.click(confirmRejectBtn);

    await waitFor(() => {
      expect(screen.queryByTestId('reject-student-modal')).not.toBeInTheDocument();
      expect(onRefreshMetrics).toHaveBeenCalledTimes(2);
    });
  });

  it('DisputeResolutionTab displays disputed transactions, timeline and actions', async () => {
    const onPreviewImage = vi.fn();
    const onRefreshMetrics = vi.fn();

    render(
      <DisputeResolutionTab
        onPreviewImage={onPreviewImage}
        onRefreshMetrics={onRefreshMetrics}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('disputes-panel')).toBeInTheDocument();
      expect(screen.getByTestId('disputes-table')).toBeInTheDocument();
    });

    // View timeline modal
    const timelineBtn = screen.getByTestId('view-dispute-timeline-btn-301');
    fireEvent.click(timelineBtn);
    const timelineModal = screen.getByTestId('dispute-timeline-modal');
    expect(timelineModal).toBeInTheDocument();
    expect(screen.getByText(/Lịch sử giao dịch/i)).toBeInTheDocument();

    // Close timeline via close button inside modal
    const closeBtn = within(timelineModal).getByRole('button', { name: 'Đóng' });
    fireEvent.click(closeBtn);
    await waitFor(() => {
      expect(screen.queryByTestId('dispute-timeline-modal')).not.toBeInTheDocument();
    });

    // Resolve dispute 302
    const resolveBtn = screen.getByTestId('resolve-dispute-btn-302');
    fireEvent.click(resolveBtn);

    await waitFor(() => {
      expect(onRefreshMetrics).toHaveBeenCalled();
    });

    // Cancel dispute 301
    const cancelBtn = screen.getByTestId('cancel-dispute-btn-301');
    fireEvent.click(cancelBtn);

    expect(screen.getByTestId('cancel-dispute-modal')).toBeInTheDocument();
    const reasonInput = screen.getByTestId('dispute-cancel-reason-input');
    fireEvent.change(reasonInput, { target: { value: 'Người bán không giao đúng hàng như thỏa thuận' } });

    const confirmCancelBtn = screen.getByTestId('confirm-cancel-dispute-btn');
    fireEvent.click(confirmCancelBtn);

    await waitFor(() => {
      expect(screen.queryByTestId('cancel-dispute-modal')).not.toBeInTheDocument();
      expect(onRefreshMetrics).toHaveBeenCalledTimes(2);
    });
  });

  it('ReportManagementTab displays reports, claims, resolves with sanction and dismisses', async () => {
    const onPreviewImage = vi.fn();
    const onRefreshMetrics = vi.fn();

    render(
      <ReportManagementTab
        onPreviewImage={onPreviewImage}
        onRefreshMetrics={onRefreshMetrics}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('reports-panel')).toBeInTheDocument();
      expect(screen.getByTestId('reports-table')).toBeInTheDocument();
    });

    // Claim pending report 401
    const claimBtn = screen.getByTestId('claim-report-btn-401');
    fireEvent.click(claimBtn);

    await waitFor(() => {
      expect(onRefreshMetrics).toHaveBeenCalled();
    });

    // Resolve report 401 with penalty
    const resolveBtn = screen.getByTestId('resolve-report-btn-401');
    fireEvent.click(resolveBtn);

    expect(screen.getByTestId('resolve-report-modal')).toBeInTheDocument();

    // Select temporary ban
    const actionSelect = screen.getByTestId('resolution-action-select');
    fireEvent.change(actionSelect, { target: { value: 'USER_TEMPORARILY_BANNED' } });

    expect(screen.getByTestId('ban-duration-days')).toBeInTheDocument();
    const notesInput = screen.getByTestId('resolve-notes-input');
    fireEvent.change(notesInput, { target: { value: 'Vi phạm quy chế hàng cấm' } });

    const confirmResolveBtn = screen.getByTestId('confirm-resolve-report-btn');
    fireEvent.click(confirmResolveBtn);

    await waitFor(() => {
      expect(screen.queryByTestId('resolve-report-modal')).not.toBeInTheDocument();
      expect(onRefreshMetrics).toHaveBeenCalledTimes(2);
    });

    // Dismiss report 402
    const dismissBtn = screen.getByTestId('dismiss-report-btn-402');
    fireEvent.click(dismissBtn);

    expect(screen.getByTestId('dismiss-report-modal')).toBeInTheDocument();
    const dismissNotes = screen.getByTestId('dismiss-notes-input');
    fireEvent.change(dismissNotes, { target: { value: 'Không đủ căn cứ vi phạm' } });

    const confirmDismissBtn = screen.getByTestId('confirm-dismiss-report-btn');
    fireEvent.click(confirmDismissBtn);

    await waitFor(() => {
      expect(screen.queryByTestId('dismiss-report-modal')).not.toBeInTheDocument();
      expect(onRefreshMetrics).toHaveBeenCalledTimes(3);
    });
  });

  it('ForbiddenKeywordsTab provides search, CRUD, and Live Test Bench', async () => {
    const onRefreshMetrics = vi.fn();

    render(<ForbiddenKeywordsTab onRefreshMetrics={onRefreshMetrics} />);

    await waitFor(() => {
      expect(screen.getByTestId('keywords-panel')).toBeInTheDocument();
      expect(screen.getByTestId('keywords-table')).toBeInTheDocument();
    });

    // Add new keyword
    const addBtn = screen.getByTestId('add-keyword-btn');
    fireEvent.click(addBtn);

    expect(screen.getByTestId('keyword-modal')).toBeInTheDocument();
    const keywordInput = screen.getByTestId('keyword-input');
    fireEvent.change(keywordInput, { target: { value: 'thuoc-la-lau' } });

    const saveBtn = screen.getByTestId('save-keyword-btn');
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(screen.queryByTestId('keyword-modal')).not.toBeInTheDocument();
      expect(onRefreshMetrics).toHaveBeenCalled();
      expect(screen.getByText('thuoc-la-lau')).toBeInTheDocument();
    });

    // Test Bench clean check
    const benchInput = screen.getByTestId('test-bench-input');
    const benchBtn = screen.getByTestId('test-bench-check-btn');

    fireEvent.change(benchInput, { target: { value: 'Sach giao trinh toan cao cap' } });
    fireEvent.click(benchBtn);

    await waitFor(() => {
      expect(screen.getByTestId('test-bench-result')).toBeInTheDocument();
      expect(screen.getByTestId('test-bench-result')).toHaveTextContent(/Văn bản hợp lệ/i);
    });

    // Test Bench prohibited check using existing forbidden term 'hack'
    fireEvent.change(benchInput, { target: { value: 'Chia se ban hack diem thi' } });
    fireEvent.click(benchBtn);

    await waitFor(() => {
      const resultBox = screen.getByTestId('test-bench-result');
      expect(resultBox).toBeInTheDocument();
      expect(resultBox).toHaveTextContent(/hack/i);
      expect(resultBox).not.toHaveTextContent(/Văn bản hợp lệ/i);
    });
  });

  it('AuditLogsTab displays audit logs and filters by target and moderator ID', async () => {
    const onRefreshMetrics = vi.fn();

    render(<AuditLogsTab onRefreshMetrics={onRefreshMetrics} />);

    await waitFor(() => {
      expect(screen.getByTestId('audit-panel')).toBeInTheDocument();
      expect(screen.getByTestId('audit-log-table')).toBeInTheDocument();
    });

    // Target filter
    const targetSelect = screen.getByTestId('audit-target-filter');
    fireEvent.change(targetSelect, { target: { value: 'LISTING' } });

    await waitFor(() => {
      expect(screen.getByTestId('audit-log-table')).toBeInTheDocument();
    });

    // Moderator ID filter
    const modInput = screen.getByTestId('audit-mod-filter');
    fireEvent.change(modInput, { target: { value: '1' } });

    await waitFor(() => {
      expect(screen.getByTestId('audit-log-table')).toBeInTheDocument();
    });
  });
});
