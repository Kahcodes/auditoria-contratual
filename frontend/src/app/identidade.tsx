import { Moon, Sun } from 'lucide-react';

export function Marca() {
  return (
    <div className="marca">
      <svg viewBox="0 0 40 36" width="36" height="32" aria-hidden="true">
        <path
          fill="currentColor"
          d="M0 33 15 3h9L9 33Zm13 0L26 7l5 10-8 16Zm14 0 6-12 6 12Z"
        />
      </svg>
      Audita
    </div>
  );
}

export function Tema({ claro, mudar }: { claro: boolean; mudar: () => void }) {
  const texto = claro ? 'Ativar tema escuro' : 'Ativar tema claro';
  return (
    <button
      type="button"
      className="icone"
      onClick={mudar}
      aria-label={texto}
      title={texto}
    >
      {claro ? <Moon /> : <Sun />}
    </button>
  );
}

// Curvas paramétricas decorativas, sem representar dados do contrato.
export function Curvas() {
  return (
    <svg
      className="curvas"
      viewBox="0 0 520 520"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
    >
      {Array.from({ length: 57 }, (_, i) => (
        <rect
          key={i}
          x={54 + i * 2.2}
          y={54 + i * 2.2}
          width={412 - i * 4.4}
          height={412 - i * 4.4}
          rx={120 - i * 1.4}
          transform={`rotate(${i * 1.6 + 16} 260 260)`}
        />
      ))}
    </svg>
  );
}
