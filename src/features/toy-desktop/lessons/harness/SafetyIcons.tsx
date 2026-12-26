/**
 * Original small icons for the safety lessons. `GrownUpIcon` shows a tall adult beside a smaller
 * child so it cannot be mistaken for a classmate or a single sender. `LeaveIcon` shows a message
 * bubble moved aside with a gentle pause hand so it does not share the app's exit door icon.
 */
export function GrownUpIcon({ className }: { readonly className?: string }) {
  return (
    <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
      {/* Adult */}
      <circle cx='22' cy='15' r='9' fill='#f6c9a0' stroke='#1f2b3a' strokeWidth='3' />
      <path d='M13 14 C13 6 31 6 31 14 C28 10 16 10 13 14 Z' fill='#5b4032' />
      <circle cx='19' cy='15' r='1.5' fill='#1f2b3a' />
      <circle cx='25' cy='15' r='1.5' fill='#1f2b3a' />
      <path d='M19 19 Q22 22 25 19' fill='none' stroke='#1f2b3a' strokeWidth='2' strokeLinecap='round' />
      <path
        d='M10 56 V36 C10 29 14 26 22 26 C30 26 34 29 34 36 V56 Z'
        fill='#3e7fa8'
        stroke='#1f2b3a'
        strokeWidth='3'
      />
      {/* Joined hand */}
      <path d='M33 38 Q37 40 40 40' fill='none' stroke='#f6c9a0' strokeWidth='6' strokeLinecap='round' />
      <path d='M33 38 Q37 40 40 40' fill='none' stroke='#1f2b3a' strokeWidth='2' strokeLinecap='round' />
      {/* Child */}
      <circle cx='46' cy='29' r='7.5' fill='#f6c9a0' stroke='#1f2b3a' strokeWidth='3' />
      <path d='M39 28 C39 21 53 21 53 28 C50 24 42 24 39 28 Z' fill='#7c4f31' />
      <circle cx='43.5' cy='29' r='1.3' fill='#1f2b3a' />
      <circle cx='48.5' cy='29' r='1.3' fill='#1f2b3a' />
      <path d='M43.5 32.5 Q46 35 48.5 32.5' fill='none' stroke='#1f2b3a' strokeWidth='1.8' strokeLinecap='round' />
      <path
        d='M37 56 V44 C37 39 40 37 46 37 C52 37 55 39 55 44 V56 Z'
        fill='#66a868'
        stroke='#1f2b3a'
        strokeWidth='3'
      />
    </svg>
  );
}

export function LeaveIcon({ className }: { readonly className?: string }) {
  return (
    <svg className={className} viewBox='0 0 64 64' aria-hidden='true'>
      {/* Envelope / message kept closed */}
      <rect x='6' y='18' width='34' height='24' rx='5' fill='#dbe7f3' stroke='#1f2b3a' strokeWidth='3' />
      <path d='M8 21 L23 32 L38 21' fill='none' stroke='#1f2b3a' strokeWidth='3' strokeLinejoin='round' />
      {/* Curved arrow stepping away from the message */}
      <path d='M38 46 Q46 46 52 36' fill='none' stroke='#3e7fa8' strokeWidth='4' strokeLinecap='round' />
      <path
        d='M45 36 L54 33 L54 43'
        fill='none'
        stroke='#3e7fa8'
        strokeWidth='4'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      {/* Small quiet cross badge */}
      <circle cx='46' cy='18' r='11' fill='#f4f6f8' stroke='#1f2b3a' strokeWidth='3' />
      <path d='M42 14 L50 22 M50 14 L42 22' fill='none' stroke='#5b6878' strokeWidth='3.5' strokeLinecap='round' />
    </svg>
  );
}
