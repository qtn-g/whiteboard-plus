export type NoticeTone = 'info' | 'ok' | 'warn';

/** A short message to the teacher, which leaves by itself. */
export interface Notice {
  readonly heading: string;
  readonly text: string;
  readonly tone: NoticeTone;
}

/** A message with one action, which stays until the teacher takes it or closes it. */
export interface Offer extends Notice {
  readonly actionLabel: string;
  readonly onAction: () => void;
}

export type QuestionTone = 'accent' | 'danger';

/** A yes or no the teacher answers before anything goes on. */
export interface Question {
  readonly heading: string;
  readonly text: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  readonly tone: QuestionTone;
}

// A type, not an interface: a Bus's schema needs the index signature only type literals have.
export type NoticeEvents = {
  shown: undefined;
};

/** How the app speaks to the teacher outside a pane: what shows it is the notifier's own business. */
export interface Notifier {
  notify(notice: Notice): void;
  offer(offer: Offer): void;
  /** Resolves `true` when the teacher confirms. */
  confirm(question: Question): Promise<boolean>;
}
