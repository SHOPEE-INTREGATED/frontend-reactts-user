export type PasswordStrengthLevel = 'empty' | 'weak' | 'medium' | 'strong';

export interface PasswordStrengthResult {
  level: PasswordStrengthLevel;
  score: 0 | 1 | 2 | 3;
  isAcceptable: boolean;
  label: string;
  description: string;
  checks: {
    minLength: boolean;
    hasUpperAndLower: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
  };
}

/** Evaluate password strength and match backend minimum rule (min 8 chars + letter + number). */
export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const minLength = password.length >= 8;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasLetter = hasLower || hasUpper;
  const hasUpperAndLower = hasLower && hasUpper;
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  const isAcceptable = minLength && hasLetter && hasNumber;

  if (password.length === 0) {
    return {
      level: 'empty',
      score: 0,
      isAcceptable: false,
      label: 'Belum diisi',
      description: 'Gunakan minimal 8 karakter dengan kombinasi huruf besar, huruf kecil, angka, dan simbol.',
      checks: { minLength, hasUpperAndLower, hasNumber, hasSymbol },
    };
  }

  if (!isAcceptable) {
    return {
      level: 'weak',
      score: 1,
      isAcceptable: false,
      label: 'Lemah (Tidak Kuat)',
      description: 'Belum memenuhi syarat minimum keamanan (min. 8 karakter, huruf, dan angka).',
      checks: { minLength, hasUpperAndLower, hasNumber, hasSymbol },
    };
  }

  const isStrong = hasUpperAndLower && (hasSymbol || password.length >= 10);
  if (isStrong) {
    return {
      level: 'strong',
      score: 3,
      isAcceptable: true,
      label: 'Kuat (Strong)',
      description: hasSymbol
        ? 'Kata sandi sangat kuat dan aman untuk akses akun pemilik.'
        : 'Kata sandi kuat. Tambahkan simbol (!@#) untuk keamanan ekstra.',
      checks: { minLength, hasUpperAndLower, hasNumber, hasSymbol },
    };
  }

  return {
    level: 'medium',
    score: 2,
    isAcceptable: true,
    label: 'Sedang (Belum Strong)',
    description: 'Sudah memenuhi syarat dasar, disarankan tambah huruf besar & simbol agar Strong.',
    checks: { minLength, hasUpperAndLower, hasNumber, hasSymbol },
  };
}

/** Extract clear field or server error message from an Axios/Laravel response. */
export function extractAuthErrorMessage(err: unknown, fallback: string): string {
  const axiosErr = err as {
    response?: {
      data?: {
        message?: string;
        errors?: Record<string, string[]>;
      };
    };
  };
  const errorsMap = axiosErr?.response?.data?.errors;
  if (errorsMap && typeof errorsMap === 'object') {
    const firstList = Object.values(errorsMap).find((list) => Array.isArray(list) && list.length > 0);
    if (firstList?.[0]) return firstList[0];
  }
  if (axiosErr?.response?.data?.message) {
    return axiosErr.response.data.message;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}
