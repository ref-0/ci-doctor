import type { CSSProperties, ReactNode } from 'react';

import logoSvg from '../../../../assets/logo-dark.svg?raw';
import { origin } from '../site';

/** A card's size, the one every network draws large. */
export const CARD_WIDTH = 1200;

export const CARD_HEIGHT = 630;

/** The site's faces, by the names `png.ts` loads them under. */
export const SANS = 'Host Grotesk';

export const MONO = 'Plex Mono';

/** ref0's tokens on the dark ground, as sRGB. */
export const C = {
  bg: '#0c0d0d',
  raised: '#161717',
  line: '#2b2c2b',
  ink: '#efeee9',
  muted: '#b4b3ac',
  faint: '#7c7c76',
} as const;

/** The space round a card's content. */
export const PAD = 56;

const logo = `data:image/svg+xml;base64,${btoa(logoSvg)}`;

/** The wordmark's width at a height, from its viewBox. */
const LOGO_RATIO = 892.7 / 146.4;

interface BoxProps {
  readonly style?: CSSProperties;
  readonly children?: ReactNode;
}

/** A flex box whose width and height hold its padding and border, as every size here means them. */
export function Box({ style, children }: BoxProps) {
  return <div style={{ display: 'flex', boxSizing: 'border-box', ...style }}>{children}</div>;
}

interface FrameProps {
  readonly path: string;
  readonly children: ReactNode;
}

/**
 * Every card's frame: the dark ground, ref0 ci-doctor's wordmark at the top left and the page's
 * address at the top right, in mono, then the card's own content.
 */
export function Frame({ path, children }: FrameProps) {
  return (
    <Box
      style={{
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        background: C.bg,
        color: C.ink,
        fontFamily: SANS,
        padding: PAD,
        flexDirection: 'column',
      }}
    >
      <Box style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <img src={logo} height={34} width={34 * LOGO_RATIO} alt="" />
        <Box
          style={{ fontFamily: MONO, fontSize: 22, color: C.faint }}
        >{`${new URL(origin).host}${path}`}</Box>
      </Box>
      {children}
    </Box>
  );
}

interface FooterProps {
  readonly left: ReactNode;
  readonly right?: ReactNode;
}

/** A card's foot: a rule, then a line at each end. */
export function Footer({ left, right }: FooterProps) {
  return (
    <Box
      style={{
        marginTop: 'auto',
        borderTop: `2px solid ${C.line}`,
        paddingTop: 26,
        justifyContent: 'space-between',
        alignItems: 'center',
        fontSize: 28,
        color: C.muted,
      }}
    >
      <Box>{left}</Box>
      <Box>{right}</Box>
    </Box>
  );
}

interface StrongProps {
  readonly children: ReactNode;
}

/** Words in full ink and bold, inside a muted line. */
export function Strong({ children }: StrongProps) {
  return <Box style={{ color: C.ink, fontWeight: 700 }}>{children}</Box>;
}
