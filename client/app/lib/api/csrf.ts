/** In-memory CSRF token (pairs with HttpOnly `csrf_token` cookie). */

let csrfToken: string | null = null;

export function getCsrfToken(): string | null {
  return csrfToken;
}

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}
