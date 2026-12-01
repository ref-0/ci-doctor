/** Whether the workshop rests now, and who is told when that changes. */
interface Resting {
  on: boolean;
  readonly listeners: Set<(on: boolean) => void>;
}

/** The workshop's rest: on while something is open over it, as the checks card's dialog is. */
const resting: Resting = { on: false, listeners: new Set() };

/** Rests the workshop, which stops drawing and falls silent, or wakes it. */
export const restWorkshop = (on: boolean) => {
  resting.on = on;
  resting.listeners.forEach((listener) => listener(on));
};

/** Tells `listener` whether the workshop rests, now and at each change, until the function it returns is called. */
export const onWorkshopRest = (listener: (on: boolean) => void) => {
  resting.listeners.add(listener);
  listener(resting.on);

  return () => {
    resting.listeners.delete(listener);
  };
};
