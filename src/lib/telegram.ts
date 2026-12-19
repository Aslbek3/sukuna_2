// "Sotuvchiga yozish": sotuvchining Telegram lichkasini tayyor matn bilan ochadi.
export function sellerChatUrl(username: string | null | undefined, text: string): string | null {
  if (!username) return null;
  return `https://t.me/${username}?text=${encodeURIComponent(text)}`;
}
