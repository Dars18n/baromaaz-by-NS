import Link from "next/link";
import MyOrders from "@/components/MyOrders";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({ title: "My Orders", description: "Track your Baromaaz orders, see delivery status and cancel an order before it is packed.", path: "/account/orders", noindex: true });

export default function MyOrdersPage() {
  return (
    <div className="container-x pt-8 pb-8 md:pt-14">
      <p className="eyebrow">My account</p>
      <h1 className="h-display mt-2 text-5xl md:text-6xl">My orders</h1>
      <p className="mt-3 max-w-xl text-sm text-ink-muted">Every order you place appears here with its latest status. <Link href="/account" className="underline underline-offset-4">Back to my account</Link></p>
      <div className="pt-8">
        <MyOrders />
      </div>
    </div>
  );
}
