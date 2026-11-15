export default function Logo({ className = "" }) {
  return (
    <span className={`inline-flex items-center leading-none ${className}`} aria-label="Baromaaz">
      {/* WebP wordmark; width/height keep its natural 650:153 ratio so nothing stretches or jumps */}
      <img src="/images/baromaaz-wordmark.webp" alt="Baromaaz" width="650" height="153" className="h-[1em] w-auto object-contain" />
    </span>
  );
}
