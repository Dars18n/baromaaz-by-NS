// Small stroke icons for the admin dashboard (no icon library needed).
const PATHS = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.6" /><rect x="14" y="3" width="7" height="7" rx="1.6" /><rect x="3" y="14" width="7" height="7" rx="1.6" /><rect x="14" y="14" width="7" height="7" rx="1.6" /></>,
  orders: <><path d="M6 3h12l2 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7l2-4Z" /><path d="M4 7h16" /><path d="M9 11a3 3 0 0 0 6 0" /></>,
  shirt: <path d="M8.5 3 3 6l2 4.5 3-1V21h8V9.5l3 1L21 6l-5.5-3a3.6 3.6 0 0 1-7 0Z" />,
  ticket: <><path d="M3 9a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v1.5a.5.5 0 0 0 .5.5h17a.5.5 0 0 0 .5-.5V17a2 2 0 0 1 0-4v0a2 2 0 0 0 0-4V7.5a.5.5 0 0 0-.5-.5h-17a.5.5 0 0 0-.5.5V9Z" /><path d="M14 7v2m0 3v0m0 3v2" /></>,
  message: <path d="M4 5.5h16a.5.5 0 0 1 .5.5v10a.5.5 0 0 1-.5.5H9.5L5 20.5V16.5H4a.5.5 0 0 1-.5-.5V6a.5.5 0 0 1 .5-.5Z" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 7 8.5 6 8.5-6" /></>,
  cart: <><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.6 12.2h11L21 7H6" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><circle cx="17.5" cy="9" r="2.5" /><path d="M17 14.5c2.4.2 4 1.8 4.5 4.5" /></>,
  rupee: <><path d="M6 3.5h12M6 8.5h12" /><path d="M6 13.5h3c6.5 0 6.5-10 0-10" /><path d="m6 13.5 8.5 7.5" /></>,
  box: <><path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" /><path d="m3 8 9 5 9-5M12 13v8" /></>,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h8" /></>,
  phone: <path d="M5.5 4h3.2l1.8 4.6-2.3 1.5a11 11 0 0 0 5.7 5.7l1.5-2.3 4.6 1.8v3.2a2 2 0 0 1-2 2A16 16 0 0 1 3.5 6a2 2 0 0 1 2-2Z" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>,
  zap: <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />,
  trend: <><path d="m3 17 6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>,
  external: <path d="M7 17 17 7M8 7h9v9" />,
  refresh: <><path d="M20 11a8 8 0 0 0-14-4L4 9" /><path d="M4 4v5h5" /><path d="M4 13a8 8 0 0 0 14 4l2-2" /><path d="M20 20v-5h-5" /></>,
  bars: <path d="M5 20V11M12 20V4M19 20v-6" />,
  download: <path d="M12 4v11m0 0-4-4m4 4 4-4M4 20h16" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  whatsapp: <><path d="M4 20l1.2-4A8 8 0 1 1 8.4 19L4 20Z" /><path d="M9 9.2c.2 2.6 2.4 5 5.6 5.6l1-1.2-1.8-.9-.8.8c-1-.4-1.9-1.3-2.4-2.4l.8-.8-.9-1.8-1.2 1Z" /></>,
  menu: <path d="M3.5 7h17M3.5 12h17M3.5 17h17" />,
  alert: <><path d="M12 3.5 2.5 20h19L12 3.5Z" /><path d="M12 10v4.5M12 17.4v.2" /></>,
  printer: <><path d="M7 9V3h10v6" /><path d="M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" /><rect x="7" y="14" width="10" height="7" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.8" /><path d="m21 16-5-5-9 9" /></>,
};

export function Icon({ name, size = 20, className = "", strokeWidth = 1.8, filled = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={`shrink-0 ${className}`}>
      {PATHS[name]}
    </svg>
  );
}
