import type { AuthContextValue } from '@/types/identity';
/** Types for layout consumers only; runtime JS/Auth behavior is unchanged. */
export function useAuth(): AuthContextValue;
