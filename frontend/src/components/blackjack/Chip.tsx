export const CHIP_VALUES = [5, 25, 100, 500];

const COLORS: Record<number, string> = {
  5: '#b3262e',
  25: '#1c7a45',
  100: '#23262e',
  500: '#6a3aa8',
};

export function formatChips(amount: number): string {
  return amount.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

export function Chip({ value, size = 56 }: { value: number; size?: number }) {
  const color = COLORS[value];
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full shadow-[0_3px_6px_rgba(0,0,0,0.45)]"
      style={{
        width: size,
        height: size,
        background: `repeating-conic-gradient(from -11deg, #f4efe3 0 22deg, ${color} 0 60deg)`,
      }}
    >
      <span
        className="grid size-[74%] place-items-center rounded-full border border-dashed border-white/60 font-extrabold text-white tabular-nums"
        style={{ background: color, fontSize: size * 0.27 }}
      >
        {size >= 40 ? value : null}
      </span>
    </span>
  );
}

/** Fewest chips that make the amount, largest at the bottom. */
export function ChipStack({ amount, size = 34 }: { amount: number; size?: number }) {
  const chips: number[] = [];
  let left = amount;
  for (const value of [...CHIP_VALUES].reverse()) {
    while (left >= value && chips.length < 6) {
      chips.push(value);
      left -= value;
    }
  }
  if (chips.length === 0) chips.push(CHIP_VALUES[0]);
  return (
    <span className="flex flex-col-reverse items-center" aria-hidden>
      {chips.map((value, index) => (
        <span key={index} style={{ marginBottom: index === 0 ? 0 : -size * 0.8, zIndex: index }}>
          <Chip value={value} size={size} />
        </span>
      ))}
    </span>
  );
}
