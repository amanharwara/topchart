export default function SwapDropIndicator({
  label = "Swap here",
}: {
  label?: string;
}) {
  return (
    <div
      aria-hidden="true"
      data-swap-target
      className="pointer-events-none absolute inset-0 z-10 border-4 border-blue-500 bg-blue-500/15"
    >
      <span className="absolute left-0 top-0 rounded-br bg-blue-600 px-1.5 py-1 text-xs font-semibold leading-none text-white shadow-sm">
        {label}
      </span>
    </div>
  );
}
