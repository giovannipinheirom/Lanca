// O HTML das páginas sempre roda dentro de iframe com sandbox e SEM allow-same-origin:
// scripts da página não acessam a sessão, os cookies nem o armazenamento do app.
export const PAGE_SANDBOX = "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox";

export type Device = "desktop" | "tablet" | "mobile";
export const DEVICE_WIDTH: Record<Device, number | null> = { desktop: null, tablet: 768, mobile: 390 };
