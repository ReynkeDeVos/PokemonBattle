const colorClasses = {
  green: { text: 'text-green-500', bg: 'bg-green-500' },
  yellow: { text: 'text-yellow-500', bg: 'bg-yellow-500' },
  red: { text: 'text-red-500', bg: 'bg-red-500' },
  blue: { text: 'text-blue-500', bg: 'bg-blue-500' },
  orange: { text: 'text-orange-500', bg: 'bg-orange-500' },
  purple: { text: 'text-purple-500', bg: 'bg-purple-500' },
};

const sizes = {
  sm: {
    container: 'p-1',
    icon: 'text-sm',
    label: 'text-[0.5625rem]',
    value: 'text-xs min-w-6',
    bar: 'h-1.5 mt-0.5',
  },
  md: {
    container: 'p-1.5',
    icon: 'text-base',
    label: 'text-xs',
    value: 'text-sm min-w-7',
    bar: 'h-2 mt-1',
  },
};

const statIcons = {
  hp: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
  speed:
    'M12 4a9 9 0 0 0-9 9c0 2.75 1.24 5.21 3.19 6.86l1.42-1.42A7 7 0 1 1 19 13c0 1.93-.78 3.68-2.05 4.95l1.42 1.42A8.96 8.96 0 0 0 21 13a9 9 0 0 0-9-9zm1 8.59l3.54-3.54-1.41-1.41L11.59 11.2A2 2 0 1 0 13 14.59z',
  attack: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z',
  defense: 'M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3z',
  spAttack: 'M12 2l2.4 7.2H22l-6 4.6 2.3 7.2L12 16.6 5.7 21l2.3-7.2-6-4.6h7.6L12 2z',
  spDefense:
    'M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3zm-1 5h2v3h3v2h-3v3h-2v-3H8v-2h3V7z',
};

// Logarithmic scale so low stats stay visible: 5 → 0%, 255 → 100%, never below 5%
const barWidth = (value) => Math.max((Math.log(Math.max(value, 5) / 5) / Math.log(255 / 5)) * 100, 5);

export default function StatBar({ icon, label, value, color, size }) {
  const s = sizes[size];
  const c = colorClasses[color];

  return (
    <div className={`flex w-full flex-col items-center overflow-hidden rounded-lg bg-white shadow-md ${s.container}`}>
      <div className="flex w-full items-center gap-0.5">
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className={`size-[1em] shrink-0 ${s.icon} ${c.text}`}>
          <path fillRule="evenodd" clipRule="evenodd" d={statIcons[icon]} />
        </svg>
        <span className={`min-w-0 flex-1 truncate text-center text-gray-700 ${s.label}`}>{label}</span>
        <span className={`shrink-0 text-right font-bold ${s.value} ${c.text}`}>{value}</span>
      </div>
      <div className={`w-full rounded-full bg-gray-300 ${s.bar}`}>
        <div className={`h-full rounded-full ${c.bg}`} style={{ width: `${barWidth(value)}%` }} />
      </div>
    </div>
  );
}
