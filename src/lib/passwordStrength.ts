const BLOCKED_WEAK_PASSWORDS = new Set([
  "admin123",
  "admin@123",
  "password123",
  "password@123",
  "12345678",
  "1234567890",
  "chatheal@2026",
  "chatheal123",
  "qwerty123",
  "welcome123",
]);

export interface PasswordStrengthResult {
  score: number;
  label: "Weak" | "Fair" | "Good" | "Strong";
  color: string;
  isBlockedWeak: boolean;
  isStrong: boolean;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const s = String(password || "");
  const isBlockedWeak = BLOCKED_WEAK_PASSWORDS.has(s.trim().toLowerCase());
  const checks = {
    minLength: s.length >= 10,
    hasUpper: /[A-Z]/.test(s),
    hasLower: /[a-z]/.test(s),
    hasNumber: /\d/.test(s),
    hasSymbol: /[^A-Za-z0-9]/.test(s),
  };

  const passedCount = Object.values(checks).filter(Boolean).length;
  const score = isBlockedWeak ? 1 : passedCount;
  const isStrong = !isBlockedWeak && passedCount === 5;

  let label: PasswordStrengthResult["label"] = "Weak";
  let color = "#dc2626";
  if (isStrong) {
    label = "Strong";
    color = "#059669";
  } else if (score >= 4) {
    label = "Good";
    color = "#0d7261";
  } else if (score >= 2) {
    label = "Fair";
    color = "#d97706";
  }

  return { score, label, color, isBlockedWeak, isStrong, checks };
}

export function generateStrongPassword(length = 16): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*?+";
  const all = upper + lower + digits + symbols;

  const pick = (pool: string) => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return pool[arr[0] % pool.length];
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < Math.max(12, length)) {
    chars.push(pick(all));
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const j = arr[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
