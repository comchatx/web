/**
 * An address as an invitation takes it, on the page and at the platform alike: trimmed, at most 254 characters, one @ with something
 * before it and a domain of dotted parts after it, and no space or comma; the provider judges the rest. Two addresses run together hold
 * two @, and are refused before a seat is bought for them.
 */
export const invitationAddress = (typed: unknown): string | undefined => {
  if (typeof typed !== "string") return undefined;
  const email = typed.trim();
  return email.length <= 254 && /^[^@\s,]+@[^@\s,.]+(\.[^@\s,.]+)+$/.test(email) ? email : undefined;
};
