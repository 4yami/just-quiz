// shared/auth.ts
// Login types and validation shared by the Vue app and Nitro server.
// Registration is a separate feature; this file only covers login.

export interface PublicUser {
  id: string;
  email: string;
  username: string;
  createdAt: number;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthValidationResult {
  valid: boolean;
  errors: string[];
}

export const normalizeLogin = (raw: unknown): LoginInput => {
  const data = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  return {
    email: typeof data.email === "string" ? data.email.trim().toLowerCase() : "",
    password: typeof data.password === "string" ? data.password : "",
  };
};

export const validateLogin = (data: unknown): AuthValidationResult => {
  const errors: string[] = [];
  const input = (data && typeof data === "object" ? data : {}) as Partial<LoginInput>;

  if (typeof input.email !== "string" || !input.email.trim()) {
    errors.push("Email is required.");
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    errors.push("Enter a valid email address.");
  }

  if (typeof input.password !== "string" || input.password.length === 0) {
    errors.push("Password is required.");
  }

  return { valid: errors.length === 0, errors };
};
