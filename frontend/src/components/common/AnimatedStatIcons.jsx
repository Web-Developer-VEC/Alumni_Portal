export function AnimatedTrophyIcon({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="trophyShine" x1="-1" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#d97706" />
          <stop offset="45%" stopColor="#fde047" />
          <stop offset="55%" stopColor="#fef9c3" />
          <stop offset="100%" stopColor="#b45309" />
          <animateTransform attributeName="gradientTransform" type="translate" values="-1 0; 1.5 0; -1 0" dur="2.2s" repeatCount="indefinite" />
        </linearGradient>
      </defs>
      {/* Twinkling star left */}
      <path d="M9 10L10.3 13L13.3 14.3L10.3 15.6L9 18.6L7.7 15.6L4.7 14.3L7.7 13L9 10Z" fill="#f59e0b">
        <animate attributeName="opacity" values="0.15;1;0.15" dur="1.4s" repeatCount="indefinite" />
        <animateTransform attributeName="transform" type="rotate" values="0 9 14; 45 9 14; 0 9 14" dur="2s" repeatCount="indefinite" />
      </path>
      {/* Twinkling star right */}
      <path d="M39 7L40.2 9.8L43 11L40.2 12.2L39 15L37.8 12.2L35 11L37.8 9.8L39 7Z" fill="#f59e0b">
        <animate attributeName="opacity" values="1;0.2;1" dur="1.7s" repeatCount="indefinite" />
        <animateTransform attributeName="transform" type="rotate" values="0 39 11; -45 39 11; 0 39 11" dur="2.2s" repeatCount="indefinite" />
      </path>
      {/* Top center sparkle */}
      <circle cx="24" cy="6" r="1.8" fill="#fbbf24">
        <animate attributeName="r" values="1;2.4;1" dur="1.5s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.3;1;0.3" dur="1.5s" repeatCount="indefinite" />
      </circle>
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0; 0 -2; 0 0" dur="2s" repeatCount="indefinite" />
        {/* Trophy handles */}
        <path d="M15 15H10.5C9.1 15 8 16.1 8 17.5V19.5C8 22.8 10.5 25.5 13.8 25.8L15.5 26" stroke="#d97706" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M33 15H37.5C38.9 15 40 16.1 40 17.5V19.5C40 22.8 37.5 25.5 34.2 25.8L32.5 26" stroke="#d97706" strokeWidth="2.4" strokeLinecap="round" />
        {/* Cup body */}
        <path d="M15 12H33V22C33 27 29 31 24 31C19 31 15 27 15 22V12Z" fill="url(#trophyShine)" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
        {/* Gleam line */}
        <path d="M19 15V22C19 24.5 20.5 26.5 22.5 27.5" stroke="#fef9c3" strokeWidth="2.2" strokeLinecap="round">
          <animate attributeName="opacity" values="0.25;1;0.25" dur="1.6s" repeatCount="indefinite" />
        </path>
        {/* Stem & base */}
        <path d="M24 31V37" stroke="#b45309" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="16" y="37" width="16" height="4" rx="2" fill="#d97706" stroke="#b45309" strokeWidth="1.6" />
      </g>
    </svg>
  );
}

export function AnimatedCommunityIcon({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Expanding halo behind leader */}
      <circle cx="24" cy="18" r="8" stroke="#fbbf24" strokeWidth="1.5" opacity="0.5">
        <animate attributeName="r" values="6;12;6" dur="2.2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.7;0;0.7" dur="2.2s" repeatCount="indefinite" />
      </circle>
      {/* Connecting pulse arcs */}
      <path d="M12 20C15 12 33 12 36 20" stroke="#f59e0b" strokeWidth="2.2" strokeDasharray="4 4" strokeLinecap="round">
        <animate attributeName="stroke-dashoffset" values="16;0" dur="1.4s" repeatCount="indefinite" />
      </path>
      <path d="M12 36C18 41 30 41 36 36" stroke="#fbbf24" strokeWidth="1.8" strokeDasharray="3 4" strokeLinecap="round">
        <animate attributeName="stroke-dashoffset" values="0;14" dur="1.6s" repeatCount="indefinite" />
      </path>
      {/* Left member */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0; 0 -3; 0 0" dur="1.8s" repeatCount="indefinite" />
        <circle cx="12" cy="21" r="3.8" fill="#fbbf24" stroke="#b45309" strokeWidth="1.8" />
        <path d="M6 34C6 30.2 8.7 27.5 12 27.5C15.3 27.5 18 30.2 18 34" stroke="#b45309" strokeWidth="2" strokeLinecap="round" fill="#fde68a" />
      </g>
      {/* Right member */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 -3; 0 0; 0 -3" dur="1.8s" repeatCount="indefinite" />
        <circle cx="36" cy="21" r="3.8" fill="#fbbf24" stroke="#b45309" strokeWidth="1.8" />
        <path d="M30 34C30 30.2 32.7 27.5 36 27.5C39.3 27.5 42 30.2 42 34" stroke="#b45309" strokeWidth="2" strokeLinecap="round" fill="#fde68a" />
      </g>
      {/* Center leader */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0; 0 -1.8; 0 0" dur="2.2s" repeatCount="indefinite" />
        <circle cx="24" cy="18" r="4.8" fill="#f59e0b" stroke="#92400e" strokeWidth="2" />
        <path d="M16 36C16 31.2 19.6 27.8 24 27.8C28.4 27.8 32 31.2 32 36" fill="#fcd34d" stroke="#92400e" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function AnimatedGradCapIcon({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Rising sparkle */}
      <path d="M11 10L12 12.2L14.2 13.2L12 14.2L11 16.4L10 14.2L7.8 13.2L10 12.2L11 10Z" fill="#f59e0b">
        <animateTransform attributeName="transform" type="translate" values="0 2; 0 -3; 0 2" dur="1.9s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.2;1;0.2" dur="1.9s" repeatCount="indefinite" />
      </path>
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0; 0 -2.5; 0 0" dur="2.2s" repeatCount="indefinite" />
        {/* Cap base */}
        <path d="M13 23V31C13 33.8 18 36 24 36C30 36 35 33.8 35 31V23" fill="#fde68a" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
        {/* Mortarboard top */}
        <path d="M6 19L24 11L42 19L24 27L6 19Z" fill="#fbbf24" stroke="#92400e" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="24" cy="19" r="2.2" fill="#92400e" />
        {/* Swinging tassel */}
        <g>
          <animateTransform attributeName="transform" type="rotate" values="-15 38 20; 15 38 20; -15 38 20" dur="1.8s" repeatCount="indefinite" />
          <path d="M38 20V31" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="38" cy="33.5" r="2.6" fill="#f59e0b" stroke="#92400e" strokeWidth="1.5" />
        </g>
      </g>
    </svg>
  );
}

export function AnimatedCalendarIcon({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 24 24; -3 24 24; 3 24 24; 0 24 24" dur="2.6s" repeatCount="indefinite" />
        {/* Calendar body */}
        <rect x="8" y="12" width="32" height="28" rx="5" fill="#fffbeb" stroke="#b45309" strokeWidth="2.2" />
        {/* Header bar */}
        <path d="M8 17C8 14.2 10.2 12 13 12H35C37.8 12 40 14.2 40 17V21H8V17Z" fill="#fbbf24" stroke="#b45309" strokeWidth="2.2" />
        {/* Binding rings */}
        <path d="M17 8V15M31 8V15" stroke="#92400e" strokeWidth="2.6" strokeLinecap="round" />
        {/* Pulsing event dots */}
        <circle cx="15" cy="27" r="1.6" fill="#f59e0b">
          <animate attributeName="opacity" values="0.2;1;0.2" dur="1.4s" repeatCount="indefinite" />
        </circle>
        <circle cx="33" cy="34" r="1.6" fill="#f59e0b">
          <animate attributeName="opacity" values="1;0.2;1" dur="1.4s" repeatCount="indefinite" />
        </circle>
        {/* Self-drawing checkmark */}
        <path
          d="M17.5 30L22 34.5L31 25.5"
          stroke="#d97706"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="24"
          strokeDashoffset="24"
        >
          <animate attributeName="stroke-dashoffset" values="24;0;0;24" keyTimes="0;0.35;0.82;1" dur="2.2s" repeatCount="indefinite" />
        </path>
      </g>
    </svg>
  );
}

export function AnimatedLandmarkIcon({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M7 19L24 9L41 19H7Z" fill="#fbbf24" stroke="#92400e" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M13 21V34M20 21V34M28 21V34M35 21V34" stroke="#b45309" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="8" y="34" width="32" height="5" rx="2" fill="#fde68a" stroke="#92400e" strokeWidth="2" />
      <path d="M24 14.5C24 14.5 21 12.2 21 10.6C21 9.6 21.8 9 22.6 9C23.2 9 23.7 9.3 24 9.8C24.3 9.3 24.8 9 25.4 9C26.2 9 27 9.6 27 10.6C27 12.2 24 14.5 24 14.5Z" fill="#dc2626">
        <animateTransform attributeName="transform" type="translate" values="0 2; 0 -3; 0 2" dur="2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.6;1;0.6" dur="2s" repeatCount="indefinite" />
      </path>
    </svg>
  );
}

export function AnimatedSparkBulbIcon({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Radiating idea rays */}
      <g stroke="#f59e0b" strokeWidth="2.4" strokeLinecap="round">
        <path d="M24 4V8">
          <animate attributeName="opacity" values="0.2;1;0.2" dur="1.3s" repeatCount="indefinite" />
        </path>
        <path d="M9 12L12 15M39 12L36 15">
          <animate attributeName="opacity" values="1;0.2;1" dur="1.3s" repeatCount="indefinite" />
        </path>
        <path d="M5 22H9M39 22H43">
          <animate attributeName="opacity" values="0.2;1;0.2" dur="1.3s" begin="0.3s" repeatCount="indefinite" />
        </path>
      </g>
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0; 0 -2; 0 0" dur="2s" repeatCount="indefinite" />
        {/* Bulb glass */}
        <path
          d="M17 31C14.5 28.8 13 25.6 13 22C13 15.9 17.9 11 24 11C30.1 11 35 15.9 35 22C35 25.6 33.5 28.8 31 31L29.5 34.5H18.5L17 31Z"
          fill="#fef3c7"
          stroke="#92400e"
          strokeWidth="2.2"
          strokeLinejoin="round"
        >
          <animate attributeName="fill" values="#fef3c7;#fde047;#fef3c7" dur="1.6s" repeatCount="indefinite" />
        </path>
        {/* Glowing inner filament */}
        <path d="M20.5 23L24 19L27.5 23M24 19V29" stroke="#d97706" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <animate attributeName="opacity" values="0.4;1;0.4" dur="1.2s" repeatCount="indefinite" />
        </path>
        {/* Bulb base */}
        <path d="M19.5 37.5H28.5M21 40.5H27" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function AnimatedLaptopIcon({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0; 0 -1.5; 0 0" dur="2.4s" repeatCount="indefinite" />
        {/* Screen */}
        <rect x="10" y="11" width="28" height="20" rx="3" fill="#fffbeb" stroke="#92400e" strokeWidth="2.2" />
        {/* Animated typing code bars */}
        <rect x="14" y="15.5" width="4" height="2.6" rx="1.3" fill="#f59e0b">
          <animate attributeName="width" values="3;16;16;3" keyTimes="0;0.35;0.85;1" dur="2.2s" repeatCount="indefinite" />
        </rect>
        <rect x="14" y="20.5" width="4" height="2.6" rx="1.3" fill="#d97706">
          <animate attributeName="width" values="3;20;20;3" keyTimes="0;0.45;0.85;1" dur="2.2s" begin="0.3s" repeatCount="indefinite" />
        </rect>
        <rect x="14" y="25.5" width="9" height="2.6" rx="1.3" fill="#fbbf24">
          <animate attributeName="width" values="2;12;12;2" keyTimes="0;0.5;0.85;1" dur="2.2s" begin="0.6s" repeatCount="indefinite" />
        </rect>
        {/* Blinking terminal cursor */}
        <rect x="28" y="25" width="2.2" height="3.6" rx="0.8" fill="#92400e">
          <animate attributeName="opacity" values="1;0;1" dur="0.8s" repeatCount="indefinite" />
        </rect>
        {/* Keyboard base */}
        <path d="M6 34H42L39 38H9L6 34Z" fill="#fde68a" stroke="#92400e" strokeWidth="2" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

export function AnimatedMicroscopeIcon({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Base & arm */}
      <path d="M12 39H36" stroke="#92400e" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M28 19C33 21 35 28 31 35" stroke="#b45309" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M15 31H27" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" />
      {/* Pulsing specimen energy & rising bubbles */}
      <circle cx="21" cy="28" r="2.5" fill="#fbbf24">
        <animate attributeName="r" values="1.8;3.6;1.8" dur="1.6s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.4;1;0.4" dur="1.6s" repeatCount="indefinite" />
      </circle>
      <circle cx="18" cy="25" r="1.4" fill="#f59e0b">
        <animateTransform attributeName="transform" type="translate" values="0 2; -2 -6; 0 2" dur="2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;1;0" dur="2s" repeatCount="indefinite" />
      </circle>
      {/* Focusing tube */}
      <g>
        <animateTransform attributeName="transform" type="rotate" values="-6 24 20; 6 24 20; -6 24 20" dur="2.2s" repeatCount="indefinite" />
        <rect x="20" y="9" width="7" height="15" rx="2" transform="rotate(22 20 9)" fill="#fde68a" stroke="#92400e" strokeWidth="2" />
      </g>
    </svg>
  );
}

export function AnimatedMedalIcon({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g>
        <animateTransform attributeName="transform" type="rotate" values="-6 24 10; 6 24 10; -6 24 10" dur="2.4s" repeatCount="indefinite" />
        {/* Ribbons */}
        <path d="M14 8H20L24 19L19 19L14 8Z" fill="#fde68a" stroke="#92400e" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M34 8H28L24 19L29 19L34 8Z" fill="#fde68a" stroke="#92400e" strokeWidth="1.8" strokeLinejoin="round" />
        {/* Medal disc */}
        <circle cx="24" cy="29" r="10" fill="#fbbf24" stroke="#92400e" strokeWidth="2.2" />
        {/* Rotating & pulsing star */}
        <path d="M24 23L25.8 26.8L30 27.4L27 30.3L27.7 34.5L24 32.5L20.3 34.5L21 30.3L18 27.4L22.2 26.8L24 23Z" fill="#fffbeb">
          <animateTransform attributeName="transform" type="rotate" values="0 24 29; 360 24 29" dur="5s" repeatCount="indefinite" />
        </path>
      </g>
    </svg>
  );
}
