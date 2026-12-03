// Distinguishes why a login failed, so the login page only says
// "Invalid credentials" when the backend actually rejected them.
export type LoginErrorKind = 'invalid-credentials' | 'unreachable' | 'http'

export class LoginError extends Error {
  readonly kind: LoginErrorKind
  readonly status?: number

  constructor(kind: LoginErrorKind, status?: number) {
    super(kind === 'http' ? `login failed (${status})` : kind)
    this.name = 'LoginError'
    this.kind = kind
    this.status = status
  }
}

export function loginErrorMessage(err: unknown): string {
  if (err instanceof LoginError) {
    switch (err.kind) {
      case 'invalid-credentials':
        return 'Invalid credentials'
      case 'unreachable':
        return 'Could not reach the server. Check the connection and try again.'
      case 'http':
        return `Login failed (HTTP ${err.status}). Please try again.`
    }
  }
  return 'Login failed. Please try again.'
}
