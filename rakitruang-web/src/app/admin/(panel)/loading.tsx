export default function Loading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Memuat">
      <div className="h-9 w-64 animate-pulse rounded-lg bg-[#E8E2D8]" />
      <div className="h-40 animate-pulse rounded-[18px] bg-[#ECE6DD]" />
      <div className="h-64 animate-pulse rounded-[18px] bg-[#ECE6DD]" />
    </div>
  );
}
