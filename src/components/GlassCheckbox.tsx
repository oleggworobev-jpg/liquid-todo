import { motion, useReducedMotion } from 'framer-motion';

interface GlassCheckboxProps {
  checked: boolean;
  onChange: () => void;
  label: string;
}

/**
 * Custom checkbox: a glass vial that "fills" with a blue liquid when checked,
 * plus a stroke-drawn tick. The fill uses a spring transition so it feels
 * physical rather than linear.
 */
export function GlassCheckbox({ checked, onChange, label }: GlassCheckboxProps) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onChange();
      }}
      whileTap={reduceMotion ? undefined : { scale: 0.86 }}
      className="group/check relative grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a84ff]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
    >
      {/* outer glass ring */}
      <span
        className={[
          'absolute inset-0 rounded-full border transition-colors duration-300',
          checked
            ? 'border-transparent'
            : 'border-black/20 bg-white/45 group-hover/check:border-black/30 dark:border-white/30 dark:bg-white/10 dark:group-hover/check:border-white/50',
        ].join(' ')}
      />

      {/* liquid fill */}
      <motion.span
        aria-hidden
        className="absolute inset-0 overflow-hidden rounded-full"
        animate={{ opacity: checked ? 1 : 0, scale: checked ? 1 : 0.6 }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 420, damping: 26, mass: 0.7 }
        }
        style={{
          background:
            'radial-gradient(120% 120% at 30% 20%, #5ac8fa 0%, #0a84ff 45%, #0a5bd8 100%)',
          boxShadow: '0 0 0 1px rgba(10,132,255,0.35), 0 4px 12px -3px rgba(10,132,255,0.55)',
        }}
      >
        {/* glass highlight inside the fill */}
        <span className="absolute inset-x-0 top-0 h-1/2 rounded-t-full bg-gradient-to-b from-white/55 to-transparent" />
      </motion.span>

      {/* tick */}
      <svg
        viewBox="0 0 24 24"
        className="relative z-10 h-3.5 w-3.5 text-white"
        fill="none"
        aria-hidden
      >
        <motion.path
          d="m5 12.6 4.4 4.3L19 7.2"
          stroke="currentColor"
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { duration: 0.28, ease: [0.22, 1, 0.36, 1], delay: checked ? 0.06 : 0 }
          }
        />
      </svg>
    </motion.button>
  );
}
