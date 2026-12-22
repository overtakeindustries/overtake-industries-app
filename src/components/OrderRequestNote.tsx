import { LiveShopLink } from "./LiveShopLink";

export function OrderRequestNote({ compact = false }: { compact?: boolean }) {
  return (
    <div className="border border-accent/40 bg-accent/10 p-3 text-sm leading-relaxed">
      <p className="font-extrabold uppercase tracking-[0.12em] text-accent-bright">Order request · no charge</p>
      <p className="mt-1 text-white/80">
        {compact
          ? "Checkout saves an order request. No card is charged, and this app does not ship merch yet."
          : "Saving this request does not charge a card and does not ship merch. It stays on your account as a summary until payments are connected."}{" "}
        To buy now, use the <LiveShopLink />.
      </p>
    </div>
  );
}
