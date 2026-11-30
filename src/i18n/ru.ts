/**
 * Russian UI copy.
 *
 * All user-facing strings live here so the components stay purely structural.
 * Entries that need a number use a function, which also handles Russian plural
 * forms (1 задача / 2 задачи / 5 задач).
 */

/** Russian plural form picker: 1 → one, 2–4 → few, everything else → many. */
function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = Math.abs(n) % 10;
  const mod100 = Math.abs(n) % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export const ru = {
  appName: 'Liquid Todo',

  window: {
    close: 'Закрыть',
    minimize: 'Свернуть',
    maximize: 'Развернуть окно',
    restore: 'Восстановить окно',
  },

  header: {
    title: 'Сегодня',
    empty: 'Список пуст',
    allDone: 'Все задачи выполнены',
    tasksLeft: (n: number) => `Осталось ${n} ${plural(n, 'задача', 'задачи', 'задач')}`,
  },

  composer: {
    placeholder: 'Добавить задачу…',
    ariaLabel: 'Новая задача',
    add: 'Добавить задачу',
  },

  filters: {
    ariaLabel: 'Фильтр задач',
    all: 'Все',
    active: 'Активные',
    completed: 'Выполненные',
  },

  toolbar: {
    clear: 'Очистить',
    clearTitle: 'Очистить выполненные задачи',
  },

  empty: {
    allDoneTitle: 'Все задачи выполнены',
    allDoneHint: 'Активных задач не осталось. Отличная работа!',
    noCompletedTitle: 'Нет выполненных задач',
    noCompletedHint: 'Отметьте задачу галочкой — и она появится здесь.',
    clearTitle: 'Список пуст',
    clearHint: 'Добавьте первую задачу — стекло всё оформит.',
    addCta: 'Добавить задачу',
  },

  footer: {
    completed: (n: number) => `Выполнено: ${n}`,
    renameHint: 'Двойной клик — переименовать',
    toAdd: 'чтобы добавить',
  },

  task: {
    reorder: (title: string) => `Переставить «${title}»`,
    reorderTitle: 'Перетащите, чтобы изменить порядок — или нажмите пробел и стрелки',
    complete: (title: string) => `Завершить «${title}»`,
    activate: (title: string) => `Вернуть в активные «${title}»`,
    editHint: 'Двойной клик — переименовать',
    focus: (title: string) => `Открыть таймер для «${title}»`,
    focusTitle: 'Таймер задачи',
    delete: (title: string) => `Удалить «${title}»`,
    timeTracked: (duration: string) => `Затрачено времени: ${duration}`,
  },

  subtasks: {
    expand: (n: number) => `Показать подзадачи (${n})`,
    collapse: 'Скрыть подзадачи',
    progress: (done: number, total: number) => `Выполнено ${done} из ${total}`,
    addPlaceholder: 'Добавить подзадачу…',
    addAria: 'Новая подзадача',
    addHint: 'Enter — добавить',
    toggle: (text: string) => `Переключить «${text}»`,
    delete: (text: string) => `Удалить подзадачу «${text}»`,
    empty: 'Пока нет подзадач',
  },

  theme: {
    system: 'Системная тема',
    light: 'Светлая тема',
    dark: 'Тёмная тема',
    switch: 'переключить',
  },

  views: {
    ariaLabel: 'Раздел приложения',
    tasks: 'Задачи',
    analytics: 'Аналитика',
  },

  analytics: {
    ariaLabel: 'Аналитика по времени',
    periods: {
      ariaLabel: 'Период аналитики',
      today: 'Сегодня',
      week: 'Неделя',
      month: 'Месяц',
      all: 'Всё время',
    },
    cards: {
      time: 'Потрачено',
      completed: 'Выполнено',
      avg: 'На задачу',
      days: 'Дней с работой',
      noTime: '—',
      daysUnit: (active: number, total: number) => `${active} из ${total}`,
    },
    chart: {
      ariaLabel: 'График активности',
      time: 'Время',
      tasks: 'Задачи',
      empty: 'Нет данных за период',
    },
    top: {
      title: 'Топ задач по времени',
    },
    journal: {
      title: 'Журнал сессий',
      manual: 'вручную',
      live: 'сейчас',
      remove: (title: string) => `Удалить запись «${title}»`,
      daySummary: (time: string, done: number) =>
        done > 0 ? `${time} · ${done} ${plural(done, 'задача', 'задачи', 'задач')}` : time,
    },
    emptyTitle: 'Пока нет данных',
    emptyHint: 'Запустите помодоро на задаче или добавьте время вручную.',
    addTime: 'Добавить время',
    addTimeTitle: 'Добавить время вручную',
    summary: (time: string, done: number) =>
      done > 0 ? `${time} · ${done} ${plural(done, 'задача', 'задачи', 'задач')}` : time,
  },

  manual: {
    ariaLabel: 'Ручная запись времени',
    taskLabel: 'Задача',
    customOption: 'Свободная запись',
    titleLabel: 'Название',
    titlePlaceholder: 'Например, созвон с клиентом',
    minutesLabel: 'Минуты',
    dateLabel: 'Дата',
    submit: 'Добавить',
    cancel: 'Отмена',
    closeHint: 'Esc — закрыть',
    hint: 'Время попадёт в выбранный день',
    errors: {
      title: 'Укажите название записи',
      minutes: 'Укажите длительность больше нуля',
      minutesMax: (max: number) => `Не больше ${max} минут в одной записи`,
    },
  },

  focus: {
    ariaLabel: 'Таймер задачи',
    session: 'Работа над задачей',
    remaining: 'осталось',
    paused: 'Пауза',
    tracked: (duration: string) => `Уже затрачено: ${duration}`,

    tabs: {
      ariaLabel: 'Режим таймера',
      simple: 'Обычный таймер',
      interval: 'Интервалы',
    },

    setup: {
      minutesLabel: 'Минуты',
      workLabel: 'Работа',
      breakLabel: 'Отдых',
      hint: 'Пусто — по умолчанию 25 минут',
      intervalHint: 'Цикл «работа / отдых» без остановки',
      start: 'Старт',
    },

    phase: {
      work: 'Время работать',
      rest: 'Время отдохнуть',
      cycle: (n: number) => `Цикл ${n}`,
    },

    ready: 'Готов',

    nextUp: (label: string) => `Далее: ${label}`,
    timeUp: 'Готово',
    timeUpHint: 'Время вышло',
    pause: 'Пауза',
    resume: 'Продолжить',
    restart: 'Заново',
    complete: 'Завершить задачу',
    cancel: 'Отмена',
    closeHint: 'Esc — отменить',
  },
} as const;
