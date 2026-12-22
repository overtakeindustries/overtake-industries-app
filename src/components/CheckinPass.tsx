export function CheckinPass({
  token,
  svg,
  checkedInAt,
}: {
  token: string;
  svg: string;
  checkedInAt: string | null;
}) {
  return (
    <div className="mt-6 border border-white/10 bg-white p-4 text-ink">
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-black/50">Digital pass</p>
      <div className="mx-auto mt-3 w-48" dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="mt-3 text-center font-extrabold tracking-[0.12em]">{token}</p>
      <p className="mt-2 text-center text-sm text-black/65">
        {checkedInAt ? "Checked in." : "Show this QR code at check-in."}
      </p>
    </div>
  );
}
