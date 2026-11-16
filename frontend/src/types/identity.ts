import type { ApiResponse } from './api';
export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';
export type StudentVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type AccountStatus = 'ACTIVE' | 'LOCKED' | 'SUSPENDED' | 'DELETED';
export interface UserProfileResponse {
  id: number; email: string; studentCode: string | null; fullName: string;
  phone: string | null; avatarUrl: string | null; verificationStatus: VerificationStatus;
  accountStatus: AccountStatus; verifiedAt: string | null; createdAt: string; roles: string[];
}
export interface LoginRequest { emailOrStudentCode: string; password: string }
export interface RegisterRequest { email: string; password: string; fullName: string; studentCode?: string; phone?: string }
export interface StudentVerificationRequest { method: 'MANUAL_REVIEW' | 'INSTITUTION_API'; evidenceReference: string; studentCode?: string }
export interface StudentVerificationResponse {
  id: number; userId: number; userEmail: string; studentCode: string | null;
  method: StudentVerificationRequest['method']; evidenceReference: string;
  status: StudentVerificationStatus; reviewedBy: number | null; reviewedAt: string | null; createdAt: string;
}
export type AuthResult = { success: true; user: UserProfileResponse } | { success: false; message: string };
/** Temporary type bridge to the unchanged JS useAuth implementation. */
export interface AuthContextValue {
  user: UserProfileResponse | null; accessToken: string | null; isLoading: boolean; isAuthenticated: boolean;
  login: (request: LoginRequest) => Promise<AuthResult>;
  register: (request: RegisterRequest) => Promise<AuthResult>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<UserProfileResponse | null>;
  verifyStudent: (request: StudentVerificationRequest) => Promise<ApiResponse<StudentVerificationResponse>>;
}
