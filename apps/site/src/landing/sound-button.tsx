import { Button, Tooltip, TooltipContent, TooltipTrigger } from '@ref0/ui';
import { MutedIcon, SoundIcon } from '@ref0/ui/icons';

interface SoundButtonProps {
  readonly on: boolean;
  readonly turn: (on: boolean) => void;
}

/**
 * The workshop's sound, `on` or off, as an ink button at the bottom right of the workshop's stage,
 * where it stays as the page scrolls, level with Enter the workshop at its middle. `turn` turns it
 * on or off.
 */
export function SoundButton({ on, turn }: SoundButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label={on ? "Turn the workshop's sound off" : "Turn the workshop's sound on"}
            aria-pressed={on}
            onClick={() => turn(!on)}
            className="absolute right-6 bottom-6 z-30 size-12 shadow-float"
          />
        }
      >
        {on ? (
          <SoundIcon aria-hidden="true" className="size-6" />
        ) : (
          <MutedIcon aria-hidden="true" className="size-6" />
        )}
      </TooltipTrigger>
      <TooltipContent side="left">{on ? 'Sound on' : 'Sound off'}</TooltipContent>
    </Tooltip>
  );
}
