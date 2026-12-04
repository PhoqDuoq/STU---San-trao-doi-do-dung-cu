import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ModeratorWorkspace } from './ModeratorWorkspace';
import { setForceMockFallback, resetMockData } from './moderatorApi';

// Mock session hook
let mockSessionValue: any = {
  status: 'authenticated',
  user: {
    id: 10,
    fullName: 'Kiểm duyệt viên STU',
    roles: ['ROLE_MODERATOR'],
    verificationStatus: 'VERIFIED',
    accountStatus: 'ACTIVE',
  },
  retry: vi.fn(),
};

vi.mock('@/features/session/Session', () => ({
  useSession: () => mockSessionValue,
}));

describe('ModeratorWorkspace Shell Component (M1+M3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setForceMockFallback(true);
    resetMockData();
    mockSessionValue = {
      status: 'authenticated',
      user: {
        id: 10,
        fullName: 'Kiểm duyệt viên STU',
        roles: ['ROLE_MODERATOR'],
        verificationStatus: 'VERIFIED',
        accountStatus: 'ACTIVE',
      },
      retry: vi.fn(),
    };
  });

  it('renders loading state when session is loading', () => {
    mockSessionValue = {
      status: 'loading',
      user: null,
      retry: vi.fn(),
    };

    render(
      <MemoryRouter>
        <ModeratorWorkspace />
      </MemoryRouter>
    );

    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('renders login prompt when user is guest', () => {
    mockSessionValue = {
      status: 'guest',
      user: null,
      retry: vi.fn(),
    };

    render(
      <MemoryRouter>
        <ModeratorWorkspace />
      </MemoryRouter>
    );

    expect(screen.getByTestId('moderator-login-prompt')).toBeInTheDocument();
    expect(screen.getByText(/Yêu cầu đăng nhập/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute(
      'href',
      '/login?redirect=%2Fmoderator'
    );
  });

  it('renders access denied banner when user lacks moderator role', () => {
    mockSessionValue = {
      status: 'authenticated',
      user: {
        id: 99,
        fullName: 'Sinh viên thông thường',
        roles: ['ROLE_USER', 'STUDENT'],
      },
      retry: vi.fn(),
    };

    render(
      <MemoryRouter>
        <ModeratorWorkspace />
      </MemoryRouter>
    );

    expect(screen.getByTestId('moderator-access-denied')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Truy cập bị từ chối/i })).toBeInTheDocument();
    expect(screen.getByText(/Bàn làm việc chỉ dành cho Kiểm duyệt viên STU/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quay lại trang chủ' })).toHaveAttribute('href', '/');
  });

  it('renders workspace shell successfully for authenticated moderator', async () => {
    render(
      <MemoryRouter>
        <ModeratorWorkspace />
      </MemoryRouter>
    );

    expect(await screen.findByTestId('moderator-workspace')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Không gian làm việc Kiểm duyệt viên STU/i })).toBeInTheDocument();
    expect(screen.getByText(/Xin chào/i)).toBeInTheDocument();

    // Verify 6 Metric Cards
    expect(screen.getByTestId('metric-pending-listings')).toBeInTheDocument();
    expect(screen.getByTestId('metric-pending-verifications')).toBeInTheDocument();
    expect(screen.getByTestId('metric-active-disputes')).toBeInTheDocument();
    expect(screen.getByTestId('metric-pending-reports')).toBeInTheDocument();
    expect(screen.getByTestId('metric-total-keywords')).toBeInTheDocument();
    expect(screen.getByTestId('metric-actions-today')).toBeInTheDocument();

    // Verify 6 Tab Buttons
    expect(screen.getByTestId('tab-listings')).toBeInTheDocument();
    expect(screen.getByTestId('tab-students')).toBeInTheDocument();
    expect(screen.getByTestId('tab-disputes')).toBeInTheDocument();
    expect(screen.getByTestId('tab-reports')).toBeInTheDocument();
    expect(screen.getByTestId('tab-keywords')).toBeInTheDocument();
    expect(screen.getByTestId('tab-audit')).toBeInTheDocument();

    // Active tab initially is listings
    expect(screen.getByTestId('listings-panel')).toBeInTheDocument();
  });

  it('switches tabs smoothly when clicking tab buttons', async () => {
    render(
      <MemoryRouter>
        <ModeratorWorkspace />
      </MemoryRouter>
    );

    // Switch to Student Verification Tab
    fireEvent.click(screen.getByTestId('tab-students'));
    expect(screen.getByTestId('students-panel')).toBeInTheDocument();

    // Switch to Dispute Resolution Tab
    fireEvent.click(screen.getByTestId('tab-disputes'));
    expect(screen.getByTestId('disputes-panel')).toBeInTheDocument();

    // Switch to Reports Tab
    fireEvent.click(screen.getByTestId('tab-reports'));
    expect(screen.getByTestId('reports-panel')).toBeInTheDocument();

    // Switch to Keywords Tab
    fireEvent.click(screen.getByTestId('tab-keywords'));
    expect(screen.getByTestId('keywords-panel')).toBeInTheDocument();

    // Switch to Audit Logs Tab
    fireEvent.click(screen.getByTestId('tab-audit'));
    expect(screen.getByTestId('audit-panel')).toBeInTheDocument();
  });

  it('switches tabs when clicking metric cards', async () => {
    render(
      <MemoryRouter>
        <ModeratorWorkspace />
      </MemoryRouter>
    );

    // Click Student Verification Metric Card
    fireEvent.click(screen.getByTestId('metric-pending-verifications'));
    expect(screen.getByTestId('students-panel')).toBeInTheDocument();

    // Click Reports Metric Card
    fireEvent.click(screen.getByTestId('metric-pending-reports'));
    expect(screen.getByTestId('reports-panel')).toBeInTheDocument();
  });

  it('displays Admin link in topbar only when user has ADMIN role', () => {
    // Normal Moderator
    const { rerender } = render(
      <MemoryRouter>
        <ModeratorWorkspace />
      </MemoryRouter>
    );
    expect(screen.queryByText('Trang Admin')).toBeNull();

    // Supervisory Admin
    mockSessionValue = {
      status: 'authenticated',
      user: {
        id: 1,
        fullName: 'Admin STU',
        roles: ['ROLE_ADMIN'],
        verificationStatus: 'VERIFIED',
        accountStatus: 'ACTIVE',
      },
      retry: vi.fn(),
    };

    rerender(
      <MemoryRouter>
        <ModeratorWorkspace />
      </MemoryRouter>
    );
    expect(screen.getByText('Trang Admin')).toBeInTheDocument();
  });
});
