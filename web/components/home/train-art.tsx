/**
 * Ilustração do topo da página inicial: um trem genérico chegando à
 * plataforma, à noite. Desenho próprio, sem a marca de nenhuma operadora.
 * Decorativa (aria-hidden); não representa nenhum trem real nem posição.
 * Animação em todas as telas (classes ta-* em globals.css), pausada fora da
 * vista (TrainArtStage): o trem chega,
 * freia, e o letreiro troca para "PRÓXIMA PARADA" e "NEXTSAMPA". Parada (só
 * com "NEXTSAMPA") para quem pede menos movimento.
 */
export function TrainArt({
  className = "",
  idPrefix = "",
  crop = false,
}: {
  className?: string;
  /** Prefixo dos ids internos (gradientes, máscaras), para duas cópias na mesma página. */
  idPrefix?: string;
  /** Preenche o quadro recortando as bordas, em vez de caber inteira. */
  crop?: boolean;
}) {
  const u = idPrefix;
  return (
    <svg
      viewBox="0 0 640 460"
      preserveAspectRatio={crop ? "xMidYMid slice" : "xMidYMid meet"}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={`${u}ta-glow`} cx="50%" cy="46%" r="55%">
          <stop offset="0" stopColor="#3d7bff" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#1f4fd0" stopOpacity="0.18" />
          <stop offset="1" stopColor="#0a1636" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${u}ta-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eef3fb" />
          <stop offset="0.55" stopColor="#b9c6dc" />
          <stop offset="1" stopColor="#7d8ba6" />
        </linearGradient>
        <linearGradient id={`${u}ta-side`} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#c3cfe2" />
          <stop offset="1" stopColor="#5b6984" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id={`${u}ta-sideR`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#aab8cf" />
          <stop offset="1" stopColor="#4a5874" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id={`${u}ta-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b2a4d" />
          <stop offset="0.5" stopColor="#0a1328" />
          <stop offset="1" stopColor="#050a18" />
        </linearGradient>
        <linearGradient id={`${u}ta-shine`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${u}ta-floor`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#13234a" stopOpacity="0" />
          <stop offset="1" stopColor="#0c1838" />
        </linearGradient>
        <radialGradient id={`${u}ta-lamp`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff8e6" />
          <stop offset="0.35" stopColor="#ffe3a3" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${u}ta-mark-blue`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#1550e8" />
          <stop offset="1" stopColor="#2f7bff" />
        </linearGradient>
        <clipPath id={`${u}ta-track`}>
          <path d="M288 460 L313 300 L327 300 L352 460 Z" />
        </clipPath>
        <filter id={`${u}ta-blur`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <linearGradient id={`${u}ta-fade`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.18" stopColor="#fff" />
          <stop offset="0.82" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id={`${u}ta-blur-sm`} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <clipPath id={`${u}ta-sign-clip`}>
          <rect x="247" y="103" width="146" height="28" rx="4" />
        </clipPath>
        {/* Grade de pontos do painel de LED */}
        <pattern id={`${u}ta-led`} width="2" height="2" patternUnits="userSpaceOnUse">
          <path d="M0 1.5 H2 M1.5 0 V2" stroke="#0a0f1d" strokeWidth="0.6" opacity="0.4" />
        </pattern>
        <mask id={`${u}ta-mask`}>
          <rect width="640" height="460" fill={`url(#${u}ta-fade)`} />
        </mask>
      </defs>

      <g mask={`url(#${u}ta-mask)`}>
        <ellipse cx="320" cy="210" rx="330" ry="240" fill={`url(#${u}ta-glow)`} />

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
        <path d="M0 460 L250 300 L390 300 L640 460 Z" fill={`url(#${u}ta-floor)`} />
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
        <g clipPath={`url(#${u}ta-track)`} opacity="0.5">
          <path className="ta-sleepers" d="M320 300 L320 470" stroke="#8fa3c8" strokeWidth="80" strokeDasharray="4 16" />
        </g>
        {/* Chegada: o trem vem do fundo do túnel, freia e para; depois a cena
            apaga e o ciclo recomeça (classe ta-approach em globals.css). */}
        <g className="ta-approach">
        {/* Fachos dos faróis */}
        <g className="ta-beam">
          <path d="M214 320 L258 320 L330 460 L60 460 Z" fill="#ffe2a0" opacity="0.08" />
          <path d="M382 320 L426 320 L580 460 L310 460 Z" fill="#ffe2a0" opacity="0.08" />
        </g>
        {/* Sombra sob o trem */}
        <ellipse cx="320" cy="390" rx="150" ry="14" fill="#000" opacity="0.45" filter={`url(#${u}ta-blur)`} />

        <g>
        {/* Frente */}
        <path
          d="M196 132 Q200 86 252 78 L388 78 Q440 86 444 132 L452 352 Q452 372 432 374 L208 374 Q188 372 188 352 Z"
          fill={`url(#${u}ta-body)`}
        />
        <path
          d="M196 132 Q200 86 252 78 L388 78 Q440 86 444 132 L452 352 Q452 372 432 374 L208 374 Q188 372 188 352 Z"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        {/* Teto e laterais azuis */}
        <path d="M204 118 Q210 88 252 82 L388 82 Q430 88 436 118 Q424 96 384 92 L256 92 Q216 96 204 118 Z" fill={`url(#${u}ta-mark-blue)`} />
        <path d="M197 122 Q199 100 212 92 L216 128 L212 236 L218 300 L206 372 Q190 370 188 352 Z" fill={`url(#${u}ta-mark-blue)`} />
        <path d="M 443 122 Q 441 100 428 92 L 424 128 L 428 236 L 422 300 L 434 372 Q 450 370 452 352 Z" fill={`url(#${u}ta-mark-blue)`} />
        <path d="M232 84 Q260 80 320 80 Q380 80 408 84" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
        <path d="M188 200 L196 200 M444 200 L452 200" stroke="#5b6984" strokeWidth="2" />
        {/* Retrovisores */}
        <rect x="176" y="150" width="10" height="34" rx="4" fill="#1a2440" />
        <rect x="454" y="150" width="10" height="34" rx="4" fill="#1a2440" />
        {/* Para-brisa */}
        <path d="M214 128 Q218 98 258 94 L382 94 Q422 98 426 128 L430 236 L210 236 Z" fill={`url(#${u}ta-glass)`} />
        <path d="M232 100 L300 100 L246 236 L212 236 Z" fill={`url(#${u}ta-shine)`} />
        <path d="M352 140 L404 140" stroke="#cfe0ff" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
        <path d="M362 152 L398 152" stroke="#cfe0ff" strokeWidth="1.5" strokeLinecap="round" opacity="0.25" />
        <path d="M214 128 Q218 98 258 94 L382 94 Q422 98 426 128 L430 236 L210 236 Z" fill="none" stroke="#2a3756" strokeWidth="3" />
        {/* Limpador */}
        <path d="M268 232 L236 166" stroke="#050a18" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="268" cy="232" r="4" fill="#050a18" />
        {/* Letreiro de LED: "SÃO PAULO" na chegada, depois "PRÓXIMA PARADA" e
            "NEXTSAMPA". Sem animação, fica só "NEXTSAMPA". */}
        <rect x="246" y="102" width="148" height="30" rx="5" fill="#0a0f1d" stroke="#2a3756" />
        <g clipPath={`url(#${u}ta-sign-clip)`} fontFamily="var(--font-geist-mono), ui-monospace, monospace" fontWeight="700" textAnchor="middle">
          <rect className="ta-sign-halo" x="246" y="102" width="148" height="30" fill="#ffb02e" opacity="0.12" filter={`url(#${u}ta-blur-sm)`} />
          <text className="ta-sign-a" x="320" y="123" fontSize="15" letterSpacing="1.5" fill="#ffb02e">
            SÃO PAULO
          </text>
          <text className="ta-sign-b" x="320" y="122" fontSize="11.5" letterSpacing="0.6" fill="#ffb02e">
            PRÓXIMA PARADA
          </text>
          <text className="ta-sign-c" x="320" y="123" fontSize="15" letterSpacing="1.5" fill="#ffc04d">
            NEXTSAMPA
          </text>
          <rect x="246" y="102" width="148" height="30" fill={`url(#${u}ta-led)`} />
        </g>
        {/* Cabine (silhueta) */}
        <path d="M296 236 Q298 200 322 196 Q346 200 348 236 Z" fill="#081022" opacity="0.9" />
        <circle cx="322" cy="182" r="12" fill="#081022" opacity="0.9" />

        {/* Painel frontal escuro com o emblema */}
        <path d="M212 244 L428 244 L436 300 Q400 314 320 316 Q240 314 204 300 Z" fill="#0b1226" />
        <path d="M212 244 L428 244" stroke="#2a3756" strokeWidth="2" />
        {/* Logo oficial do Nextsampa (a mesma de components/brand.tsx) */}
        <rect x="286" y="250" width="68" height="52" rx="12" fill="#0b1226" />
        <svg x="293" y="258" width="54" height="38" viewBox="0 0 120 84">
          <path d="M79 58 L98 4 H115 L96 58 Z" fill={`url(#${u}ta-mark-blue)`} />
          <path d="M26 96 L50 36 L84 78" fill="none" stroke={`url(#${u}ta-mark-blue)`} strokeWidth="15" strokeLinejoin="round" />
          <path d="M3 96 L36 14 Q40 5 49 11 L92 56" fill="none" stroke="#0b1226" strokeWidth="25" strokeLinejoin="round" />
          <path d="M3 96 L36 14 Q40 5 49 11 L92 56" fill="none" stroke="#fff" strokeWidth="17" strokeLinejoin="round" />
          <circle cx="92" cy="56" r="13.5" fill="#0b1226" />
          <circle cx="92" cy="56" r="11" fill="#fff" />
          <circle className="ta-node" cx="92" cy="56" r="7.5" fill="none" stroke="#1f6bff" strokeWidth="3" />
          <circle cx="92" cy="56" r="4.3" fill="#0b1226" />
        </svg>

        {/* Faróis */}
        <g className="ta-lamp">
          <ellipse cx="236" cy="318" rx="40" ry="24" fill={`url(#${u}ta-lamp)`} filter={`url(#${u}ta-blur)`} />
          <ellipse cx="404" cy="318" rx="40" ry="24" fill={`url(#${u}ta-lamp)`} filter={`url(#${u}ta-blur)`} />
        </g>
        {/* Luzes de LED azuis acima dos faróis */}
        <g className="ta-led-brow">
          <path d="M212 292 Q240 284 270 294" fill="none" stroke="#4d8dff" strokeWidth="7" strokeLinecap="round" opacity="0.6" filter={`url(#${u}ta-blur-sm)`} />
          <path d="M428 292 Q400 284 370 294" fill="none" stroke="#4d8dff" strokeWidth="7" strokeLinecap="round" opacity="0.6" filter={`url(#${u}ta-blur-sm)`} />
          <path d="M212 292 Q240 284 270 294" fill="none" stroke="#9cc2ff" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M428 292 Q400 284 370 294" fill="none" stroke="#9cc2ff" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        {/* Faróis duplos */}
        <path d="M206 304 L264 306 L260 332 L212 330 Z" fill="#0b1226" stroke="#2a3756" />
        <path d="M434 304 L376 306 L380 332 L428 330 Z" fill="#0b1226" stroke="#2a3756" />
        {[226, 246, 394, 414].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="318" r="7.5" fill="#fff6dc" />
            <circle cx={cx} cy="318" r="4.5" fill="#ffffff" />
          </g>
        ))}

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
        <ellipse cx="236" cy="420" rx="60" ry="10" fill="#ffd27a" opacity="0.18" filter={`url(#${u}ta-blur)`} />
        <ellipse cx="404" cy="420" rx="60" ry="10" fill="#ffd27a" opacity="0.18" filter={`url(#${u}ta-blur)`} />
        </g>
      </g>
    </svg>
  );
}
