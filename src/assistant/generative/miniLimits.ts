// Wire limits are independent of the ordinary chat/reader budgets. Only an
// explicitly negotiated miniapp may carry the larger authored document.
export const authorArgs = 10_000;
export const argumentLimit = (tool: unknown) => (tool === 'miniapp' ? authorArgs : 6000);
export const resultChars = 6144;
export const longFieldChars = 640;
