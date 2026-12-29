/** One element the suite acts on. Selectors are ordered from most to least preferred. */
export interface ElementSpec {
  key: string;
  primary: string;
  fallbacks?: string[];
}

export type ControlKind = 'click' | 'text' | 'checkbox' | 'radio' | 'select';

/** What we remember about an element so we can recognise it after a change. */
export interface Fingerprint {
  kind: ControlKind;
  tag: string;
  id: string;
  name: string;
  text: string;
  label: string;
  placeholder: string;
  classes: string[];
  context: string;
}

export interface Candidate extends Fingerprint {
  visible: boolean;
  /** A CSS selector that matched only this element when it was read. */
  selector: string;
}

export interface HealingEvent {
  key: string;
  action: string;
  from: string;
  to: string;
  strategy: 'fallback' | 'fingerprint';
  /** 0 to 1. Fallbacks are hand-written, so they have no score. */
  score: number | null;
  runnerUpScore: number | null;
  url: string;
}
