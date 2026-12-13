/** A skill as the workshop shows it: its name, its line, and its mark as drawn on the page. */
export interface WorkshopSkill {
  readonly name: string;
  readonly words: string;
  readonly icon: SVGSVGElement | null;
}

/** The radio as the page shows its controls while the camera is close on it: its tracks, which plays, and whether it plays. */
export interface RadioState {
  readonly tracks: ReadonlyArray<string>;
  readonly track: number;
  readonly playing: boolean;
}

/** The page elements and callbacks both views of the skills shelf use. */
export interface Stage {
  readonly host: HTMLElement;
  readonly skills: ReadonlyArray<WorkshopSkill>;
  readonly labels: ReadonlyArray<HTMLElement>;
  readonly tip: {
    readonly host: HTMLElement;
    readonly title: HTMLElement;
    readonly detail: HTMLElement;
  };
  readonly hint: {
    readonly host: HTMLElement;
    readonly words: HTMLElement;
    readonly ring: SVGElement;
    readonly arms: HTMLElement;
  };
  readonly bubble: {
    readonly host: HTMLElement;
    readonly spoken: HTMLElement;
    readonly unspoken: HTMLElement;
  };
  readonly still: boolean;
  readonly onFocus: (index: number | null) => void;
  readonly onSound: (on: boolean) => void;
  readonly onRadio: (radio: RadioState | null) => void;
  readonly onProgress: (share: number, words: string) => void;
}

/** Everything the public shelf can do on the page. */
export interface Shelf {
  readonly coverColours: (index: number) => readonly [cloth: string, foil: string];
  readonly focus: (index: number | null) => void;
  readonly browse: () => void;
  readonly point: (index: number | null) => void;
  readonly rest: (on: boolean) => void;
  readonly dispose: () => void;
}

/** Controls for the full scene, built only in workshop mode. */
export interface Workshop extends Shelf {
  readonly enter: () => void;
  readonly sound: (on: boolean) => void;
  readonly radio: {
    readonly play: (on: boolean) => void;
    readonly step: (by: number) => void;
    readonly choose: (index: number) => void;
  };
}
