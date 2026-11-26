// bolder weight for the dashboard headings (admin screens only)
import "@fontsource/jost/latin-600.css";

export const metadata = {
  title: "Admin",
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

export default function AdminLayout({ children }) {
  return children;
}
