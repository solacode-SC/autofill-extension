import React from 'react';

/**
 * Playful illustrated AutoFill AI mascot ("DocuBot") peeking over cards,
 * inspired by cozy neo-brutalist illustration style.
 */
export function PeekingMascot({ className = 'w-24 h-14' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 70"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Sparkle leaves / antenna accents */}
      <path
        d="M52 24C44 14 48 4 58 6C64 8 64 18 58 24"
        fill="#4ADE80"
        stroke="#18181B"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M66 23C72 13 82 11 84 19C85 25 76 28 69 27"
        fill="#A78BFA"
        stroke="#18181B"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M40 27C32 20 27 25 30 32C32 36 39 36 44 33"
        fill="#38BDF8"
        stroke="#18181B"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Rounded Document/Bot Body */}
      <path
        d="M34 34C34 25.1634 41.1634 18 50 18H70C78.8366 18 86 25.1634 86 34V62H34V34Z"
        fill="#FEF3C7"
        stroke="#18181B"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Cute inner paper lines */}
      <path
        d="M46 27H74"
        stroke="#F59E0B"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.45"
      />
      {/* Eyes */}
      <circle cx="49" cy="40" r="3.4" fill="#18181B" />
      <circle cx="71" cy="40" r="3.4" fill="#18181B" />
      <circle cx="50.2" cy="38.8" r="1.1" fill="#FFFFFF" />
      <circle cx="72.2" cy="38.8" r="1.1" fill="#FFFFFF" />
      {/* Rosy cheeks */}
      <ellipse cx="42" cy="45" rx="3.5" ry="2" fill="#FDA4AF" opacity="0.85" />
      <ellipse cx="78" cy="45" rx="3.5" ry="2" fill="#FDA4AF" opacity="0.85" />
      {/* Tiny happy smile */}
      <path
        d="M56 44.5C57.5 47 62.5 47 64 44.5"
        stroke="#18181B"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Peeking paws resting on card edge */}
      <rect
        x="41"
        y="55"
        width="13"
        height="10"
        rx="5"
        fill="#FDE68A"
        stroke="#18181B"
        strokeWidth="2.6"
      />
      <rect
        x="66"
        y="55"
        width="13"
        height="10"
        rx="5"
        fill="#FDE68A"
        stroke="#18181B"
        strokeWidth="2.6"
      />
      {/* Floating AI sparkle */}
      <path
        d="M95 28L97 33L102 35L97 37L95 42L93 37L88 35L93 33L95 28Z"
        fill="#FACC15"
        stroke="#18181B"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandLogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="11"
        fill="#6366F1"
        stroke="#111827"
        strokeWidth="2.5"
      />
      <rect x="9" y="11" width="14" height="4" rx="2" fill="#FFFFFF" />
      <rect x="9" y="18" width="18" height="4" rx="2" fill="#FFFFFF" opacity="0.88" />
      <rect x="9" y="25" width="11" height="4" rx="2" fill="#FFFFFF" opacity="0.75" />
      <path
        d="M28 19L29.8 23.2L34 25L29.8 26.8L28 31L26.2 26.8L22 25L26.2 23.2L28 19Z"
        fill="#FEF08A"
        stroke="#18181B"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
