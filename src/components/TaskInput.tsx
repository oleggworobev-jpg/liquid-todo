import { AnimatePresence, motion } from 'framer-motion';
import { forwardRef, useState } from 'react';
import { ru } from '../i18n/ru';
import { PlusIcon } from './Icons';

interface TaskInputProps {
  onAdd: (title: string) => void;
}

/**
 * The composer. Grows softly on focus, and nudges horizontally if the user
 * tries to submit an empty task.
 */
export const TaskInput = forwardRef<HTMLInputElement, TaskInputProps>(function TaskInput(
  { onAdd },
  ref,
) {
  const [value, setValue] = useState('');
  const [shake, setShake] = useState(0);

  const submit = () => {
    const trimmed = value.trim();
    if (!trimmed) {
      setShake((n) => n + 1);
      return;
    }
    onAdd(trimmed);
    setValue('');
  };

  return (
    <motion.form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      animate={shake ? { x: [0, -6, 5, -3, 0] } : { x: 0 }}
      transition={{ duration: 0.32, ease: 'easeOut' }}
      className="relative"
    >
      <div className="glass glass-sheen group flex items-center gap-2 rounded-2xl px-2.5 py-2 transition-shadow duration-300 focus-within:shadow-[0_0_0_3px_rgba(10,132,255,0.18),0_18px_40px_-18px_rgba(16,24,40,0.35)]">
        <input
          ref={ref}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={ru.composer.placeholder}
          aria-label={ru.composer.ariaLabel}
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-[15px] text-black/85 placeholder:text-black/35 focus:outline-none dark:text-white/90 dark:placeholder:text-white/30"
        />

        <AnimatePresence initial={false}>
          <motion.button
            key="add"
            type="submit"
            aria-label={ru.composer.add}
            disabled={!value.trim()}
            initial={false}
            animate={{
              scale: value.trim() ? 1 : 0.92,
              opacity: value.trim() ? 1 : 0.55,
            }}
            whileTap={value.trim() ? { scale: 0.88 } : undefined}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white transition-colors duration-300 disabled:cursor-default"
            style={{
              background: value.trim()
                ? 'radial-gradient(120% 120% at 30% 20%, #62b6ff 0%, #0a84ff 55%, #0a5fd0 100%)'
                : 'rgb(120 120 130 / 0.25)',
              boxShadow: value.trim()
                ? '0 0 0 1px rgba(10,132,255,0.3), 0 6px 16px -6px rgba(10,132,255,0.7), inset 0 1px 0 rgba(255,255,255,0.45)'
                : 'inset 0 1px 0 rgba(255,255,255,0.25)',
            }}
          >
            <PlusIcon className="h-4 w-4" strokeWidth={2.4} />
          </motion.button>
        </AnimatePresence>
      </div>
    </motion.form>
  );
});
