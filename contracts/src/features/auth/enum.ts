export enum EOtpPurpose {
  EMAIL_LOGIN = "email_login",
  PASSWORD_RESET = "password_reset",
  /** Second step of a sign-in — see `ETwoFactorMethod`. */
  TWO_FACTOR = "two_factor",
  /**
   * Second step after an email-code sign-in — the inbox is already proven,
   * so only the app or a backup code completes it.
   */
  TWO_FACTOR_APP = "two_factor_app",
  /** Proves the inbox before email codes are turned on as a second factor. */
  TWO_FACTOR_SETUP = "two_factor_setup",
}

/** Ways to pass the second step of a sign-in. */
export enum ETwoFactorMethod {
  EMAIL = "email",
  TOTP = "totp",
  /** One-time backup code — accepted while any method is on. */
  RECOVERY_CODE = "recovery_code",
}
