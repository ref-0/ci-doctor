import { MathUtils, Vector3 } from 'three';
import { groupOf } from '../kit/parts';
import { holdBook } from './motion';
import type { RobotModel } from './robot-model';
import type { ShelfModel } from './shelf-model';

/** How much of a robot's taking a book is the slide out along its ledge, before it lifts the book to its hands. */
export const slideShare = 0.25;

const eased = (share: number) => MathUtils.smoothstep(share, 0, 1);

interface ShelfReader {
  readonly id: number;
  readonly amount: number;
}

/** The two scenes share the same slide off a ledge, hand placement and return to the shelf. */
export const readingOfShelf = (
  shelfParts: ShelfModel,
  robotModels: ReadonlyArray<RobotModel>,
  readerOf: (index: number) => ShelfReader | null,
  bookOut: (index: number) => number,
  still: boolean,
) => {
  const readAts = robotModels.map((model) => {
    const at = groupOf([], [-0.11, -0.08, -0.02], [0.42, Math.PI, 0]);
    at.scale.setScalar(0.6);
    model.front.add(at);

    return at;
  });
  const bookPulls = shelfParts.books.map(() => 0);
  /** How far each book is from its ledge toward the hands of the robot reading it, eased, and which robot, kept while the book goes back. */
  const holds = shelfParts.books.map(() => ({ share: 0, by: -1 }));
  const leftCorner = new Vector3();
  const rightCorner = new Vector3();

  return (seconds: number, day: number, clock: number) => {
    const ink = 0.12 + (1 - day) * 0.25;
    shelfParts.books.forEach((book, index) => {
      const hold = holds[index];
      const reader = readerOf(index);
      const goal = reader?.amount ?? 0;
      if (hold === undefined) return;

      if (reader !== null && goal > 0) hold.by = reader.id;
      hold.share += Math.max(-seconds * 2.5, Math.min(seconds * 2.5, goal - hold.share));
      const hands = readAts[hold.by];

      if (hold.share > slideShare && hands !== undefined) {
        const share = (hold.share - slideShare) / (1 - slideShare);
        // Let the cover swing clear of the torso, then centre the spine between both hands.
        const open = eased((share - 0.47) / 0.5);
        hands.position.x = -0.11 * open;
        hands.position.z = -0.02 + 0.155 * Math.sin(Math.PI * open);
        hands.updateWorldMatrix(true, false);
        book.hold(hands.matrixWorld, eased(share), open);
        bookPulls[index] = 1;
        book.cover.emissiveIntensity = ink + 0.45;
      } else {
        const was = bookPulls[index] ?? 0;
        const goalPull = Math.max(bookOut(index), hold.share / slideShare);
        const pull = Math.max(
          hold.share / slideShare,
          still ? goalPull : was + (goalPull - was) * (1 - Math.exp(-10 * seconds)),
        );
        bookPulls[index] = pull;
        book.pull(pull);
        book.cover.emissiveIntensity = ink + pull * 0.45;
      }

      const worker = reader === null ? undefined : robotModels[reader.id];

      if (worker !== undefined && hold.share > 0) {
        book.edges(leftCorner, rightCorner);
        holdBook(worker, leftCorner, rightCorner, eased(hold.share / slideShare));
      }
    });

    const pulse = still ? 1 : 0.85 + 0.15 * Math.sin(clock * 3.2);
    shelfParts.bulbs.emissiveIntensity = (1.1 + (1 - day) * 1.6) * pulse;
    shelfParts.sign.emissiveIntensity = 0.55 + (1 - day) * 0.55;
  };
};
