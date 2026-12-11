/**
 * Ilustração do topo da página inicial: um trem genérico chegando à
 * plataforma, à noite. Desenho próprio, sem a marca de nenhuma operadora.
 * Decorativa (aria-hidden); não representa nenhum trem real nem posição.
 * Animação leve só em telas largas (classes ta-* em globals.css), parada
 * para quem pede menos movimento.
 */
export function TrainArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 640 460" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="ta-glow" cx="50%" cy="46%" r="55%">
          <stop offset="0" stopColor="#3d7bff" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#1f4fd0" stopOpacity="0.18" />
          <stop offset="1" stopColor="#0a1636" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ta-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eef3fb" />
          <stop offset="0.55" stopColor="#b9c6dc" />
          <stop offset="1" stopColor="#7d8ba6" />
        </linearGradient>
        <linearGradient id="ta-side" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#c3cfe2" />
          <stop offset="1" stopColor="#5b6984" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="ta-sideR" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#aab8cf" />
          <stop offset="1" stopColor="#4a5874" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id="ta-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b2a4d" />
          <stop offset="0.5" stopColor="#0a1328" />
          <stop offset="1" stopColor="#050a18" />
        </linearGradient>
        <linearGradient id="ta-shine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ta-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#13234a" stopOpacity="0" />
          <stop offset="1" stopColor="#0c1838" />
        </linearGradient>
        <radialGradient id="ta-lamp" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff8e6" />
          <stop offset="0.35" stopColor="#ffe3a3" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ta-mark-blue" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#1550e8" />
          <stop offset="1" stopColor="#2f7bff" />
        </linearGradient>
        <clipPath id="ta-track">
          <path d="M288 460 L313 300 L327 300 L352 460 Z" />
        </clipPath>
        <filter id="ta-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <linearGradient id="ta-fade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.18" stopColor="#fff" />
          <stop offset="0.82" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="ta-mask">
          <rect width="640" height="460" fill="url(#ta-fade)" />
        </mask>
      </defs>

      <g mask="url(#ta-mask)">
        <ellipse cx="320" cy="210" rx="330" ry="240" fill="url(#ta-glow)" />

        {/* Luzes do teto, em perspectiva */}
        {[0, 1, 2, 3, 4].map((i) => {
          const t = i / 4;
          const y = 20 + t * 70;
          const w = 210 - t * 140;
          return (
            <g key={i} opacity={0.9 - t * 0.5} className="ta-ceiling" style={{ animationDelay: `${(4 - i) * 0.18}s` }}>
              <rect x={70 + t * 150} y={y} width={w * 0.55} height={4 - t * 2} rx="2" fill="#cfe0ff" />
              <rect x={570 - t * 150 - w * 0.55} y={y} width={w * 0.55} height={4 - t * 2} rx="2" fill="#cfe0ff" />
            </g>
          );
        })}

        {/* Piso da plataforma e faixa de segurança */}
        <path d="M0 460 L250 300 L390 300 L640 460 Z" fill="url(#ta-floor)" />
        <path d="M120 460 L262 318 L270 318 L140 460 Z" fill="#f5c542" opacity="0.55" />
        <path d="M520 460 L378 318 L370 318 L500 460 Z" fill="#f5c542" opacity="0.55" />

        {/* Paredes do túnel com painéis iluminados */}
        {[0, 1, 2, 3].map((i) => {
          const t = i / 3;
          const x = 30 + t * 120;
          const h = 150 - t * 70;
          const y = 120 + t * 40;
          return (
            <g key={i} opacity={0.55 - t * 0.3} className="ta-panel" style={{ animationDelay: `${(3 - i) * 0.35}s` }}>
              <rect x={x} y={y} width={16 - t * 8} height={h} rx="3" fill="#6f9bff" />
              <rect x={610 - x - (16 - t * 8)} y={y} width={16 - t * 8} height={h} rx="3" fill="#6f9bff" />
            </g>
          );
        })}
        {/* Trilhos */}
        <path d="M286 460 L312 300 L316 300 L298 460 Z" fill="#8fa3c8" opacity="0.35" />
        <path d="M354 460 L328 300 L324 300 L342 460 Z" fill="#8fa3c8" opacity="0.35" />
        {/* Dormentes correndo sob o trem */}
        <g clipPath="url(#ta-track)" opacity="0.5">
          <path className="ta-sleepers" d="M320 300 L320 470" stroke="#8fa3c8" strokeWidth="80" strokeDasharray="4 16" />
        </g>
        {/* Fachos dos faróis */}
        <g className="ta-beam">
          <path d="M214 320 L258 320 L330 460 L60 460 Z" fill="#ffe2a0" opacity="0.08" />
          <path d="M382 320 L426 320 L580 460 L310 460 Z" fill="#ffe2a0" opacity="0.08" />
        </g>
        {/* Sombra sob o trem */}
        <ellipse cx="320" cy="390" rx="150" ry="14" fill="#000" opacity="0.45" filter="url(#ta-blur)" />

        <g className="ta-train">
        {/* Frente */}
        <path
          d="M196 132 Q200 86 252 78 L388 78 Q440 86 444 132 L452 352 Q452 372 432 374 L208 374 Q188 372 188 352 Z"
          fill="url(#ta-body)"
        />
        <path
          d="M196 132 Q200 86 252 78 L388 78 Q440 86 444 132 L452 352 Q452 372 432 374 L208 374 Q188 372 188 352 Z"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        <path d="M232 84 Q260 80 320 80 Q380 80 408 84" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
        <path d="M188 200 L196 200 M444 200 L452 200" stroke="#5b6984" strokeWidth="2" />
        {/* Retrovisores */}
        <rect x="176" y="150" width="10" height="34" rx="4" fill="#1a2440" />
        <rect x="454" y="150" width="10" height="34" rx="4" fill="#1a2440" />
        {/* Para-brisa */}
        <path d="M214 128 Q218 98 258 94 L382 94 Q422 98 426 128 L430 236 L210 236 Z" fill="url(#ta-glass)" />
        <path d="M232 100 L300 100 L246 236 L212 236 Z" fill="url(#ta-shine)" />
        <path d="M352 140 L404 140" stroke="#cfe0ff" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
        <path d="M362 152 L398 152" stroke="#cfe0ff" strokeWidth="1.5" strokeLinecap="round" opacity="0.25" />
        <path d="M214 128 Q218 98 258 94 L382 94 Q422 98 426 128 L430 236 L210 236 Z" fill="none" stroke="#2a3756" strokeWidth="3" />
        {/* Letreiro */}
        <rect x="262" y="104" width="116" height="24" rx="4" fill="#0a0f1d" stroke="#2a3756" />
        <text
          x="320"
          y="121"
          textAnchor="middle"
          fontFamily="var(--font-geist-mono), ui-monospace, monospace"
          fontSize="12"
          fontWeight="700"
          letterSpacing="1.5"
          fill="#ffb02e"
        >
          SÃO PAULO
        </text>
        {/* Cabine (silhueta) */}
        <path d="M296 236 Q298 200 322 196 Q346 200 348 236 Z" fill="#081022" opacity="0.9" />
        <circle cx="322" cy="182" r="12" fill="#081022" opacity="0.9" />

        {/* Faixa azul e emblema */}
        <path d="M188 268 L452 268 L452 284 L188 284 Z" fill="#1f6bff" />
        <path d="M188 284 L452 284 L452 290 L188 290 Z" fill="#0f3fb3" />
        {/* Logo oficial do Nextsampa (a mesma de components/brand.tsx) */}
        <rect x="286" y="244" width="68" height="52" rx="12" fill="#050b1c" stroke="#6aa5ff" strokeWidth="1.5" />
        <svg x="293" y="252" width="54" height="38" viewBox="0 0 120 84">
          <path d="M79 58 L98 4 H115 L96 58 Z" fill="url(#ta-mark-blue)" />
          <path d="M26 96 L50 36 L84 78" fill="none" stroke="url(#ta-mark-blue)" strokeWidth="15" strokeLinejoin="round" />
          <path d="M3 96 L36 14 Q40 5 49 11 L92 56" fill="none" stroke="#050b1c" strokeWidth="25" strokeLinejoin="round" />
          <path d="M3 96 L36 14 Q40 5 49 11 L92 56" fill="none" stroke="#fff" strokeWidth="17" strokeLinejoin="round" />
          <circle cx="92" cy="56" r="13.5" fill="#050b1c" />
          <circle cx="92" cy="56" r="11" fill="#fff" />
          <circle className="ta-node" cx="92" cy="56" r="7.5" fill="none" stroke="#1f6bff" strokeWidth="3" />
          <circle cx="92" cy="56" r="4.3" fill="#050b1c" />
        </svg>

        {/* Faróis */}
        <g className="ta-lamp">
          <ellipse cx="236" cy="318" rx="40" ry="24" fill="url(#ta-lamp)" filter="url(#ta-blur)" />
          <ellipse cx="404" cy="318" rx="40" ry="24" fill="url(#ta-lamp)" filter="url(#ta-blur)" />
        </g>
        <rect x="214" y="308" width="44" height="18" rx="9" fill="#fff6dc" />
        <rect x="382" y="308" width="44" height="18" rx="9" fill="#fff6dc" />
        <rect x="222" y="312" width="28" height="10" rx="5" fill="#ffffff" />
        <rect x="390" y="312" width="28" height="10" rx="5" fill="#ffffff" />

        {/* Saia e engate */}
        <path d="M196 344 L444 344 L448 370 Q448 384 430 386 L210 386 Q192 384 192 370 Z" fill="#1a2440" />
        <rect x="300" y="352" width="40" height="22" rx="4" fill="#0b1226" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={226 + i * 12} y="356" width="7" height="14" rx="2" fill="#0b1226" />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={378 + i * 12} y="356" width="7" height="14" rx="2" fill="#0b1226" />
        ))}
        </g>
        {/* Reflexo dos faróis no piso */}
        <ellipse cx="236" cy="420" rx="60" ry="10" fill="#ffd27a" opacity="0.18" filter="url(#ta-blur)" />
        <ellipse cx="404" cy="420" rx="60" ry="10" fill="#ffd27a" opacity="0.18" filter="url(#ta-blur)" />
      </g>
    </svg>
  );
}
