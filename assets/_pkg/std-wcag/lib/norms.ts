// The norms a browser judges, and which of them a finding belongs to. The rules are axe-core's and two of our own; what
// they mean is kept by success criterion, so a rule axe-core adds later finds its norm by itself.
import type { Found } from './screens.ts';

export const LOOKED = {
  'WCAG-R04': {
    band: 'missing', title: 'Text can be read on what lies behind it',
    expects: 'text has a contrast of 4.5:1 with its background, 3:1 when it is large, and a link inside a text differs by more than its colour',
    because: 'Pale grey and white on a bright colour look clean on a designer\'s screen and vanish on a cheap one, in the sun and for one man in twelve.',
    rail: 'Take the text step of a hue, not the hue itself; make the fill under white text one step deeper.',
  },
  'WCAG-R05': {
    band: 'missing', title: 'Every picture, field and button has a name',
    expects: 'a picture, field, button, link, frame and indicator has a name in words that a program can read out',
    because: 'A button that is only an icon is announced as "button", and nobody can press it by voice.',
    rail: 'Tie a label to the field; give a button with an icon an aria-label; give a picture that says nothing an empty alt.',
  },
  'WCAG-R06': {
    band: 'missing', title: 'The markup says what a thing is',
    expects: 'roles, states and their attributes are ones ARIA allows, and lists, tables and trees have the parts they must have',
    because: 'A wrong role is worse than none: a screen reader promises a list and the person finds nothing in it.',
    rail: 'Use the element of HTML that does the job; add ARIA only for what HTML has no element for.',
  },
  'WCAG-R07': {
    band: 'missing', title: 'The keyboard reaches everything and shows where it is',
    expects: 'what can be pressed or scrolled can be reached by the Tab key, and it looks different while it has the focus',
    because: 'A person without a mouse who cannot see the focus is lost on the first press of Tab.',
    rail: 'Style :focus-visible last, so that no state of the element covers it; never write outline: none alone.',
  },
  'WCAG-R08': {
    band: 'missing', title: 'A finger can hit it',
    expects: 'what can be pressed is 24 by 24 CSS pixels, or has that much room around it',
    because: 'Small neighbours are pressed by mistake by everybody on a phone, and always by a hand that trembles.',
    rail: 'Make the pressed area larger than the picture in it, or put the middles of small things 24 pixels apart.',
  },
  'WCAG-R09': {
    band: 'missing', title: 'A page says what it is and lets itself be changed',
    expects: 'a page has a title and a language, a way past what repeats, can be zoomed and turned, and does not start or reload anything by itself',
    because: 'The title and the language are the first things a screen reader says; a page that forbids zoom cannot be read at all by some.',
    rail: 'Write <html lang> and <title>, put the content into <main>, and leave user-scalable out of the viewport.',
  },
  'WCAG-R10': {
    band: 'missing', title: 'A page fits a narrow window',
    expects: 'at a width of 320 CSS pixels a page does not scroll sideways; a wide table or a board scrolls inside its own box',
    because: 'That is what a page is at a zoom of 400 percent, and with it reading a line means scrolling twice.',
    rail: 'Let rows wrap, give wide things a box with overflow-x: auto, and use min(100%, …) where a width is fixed.',
  },
} as const;

/** The criteria (as axe-core tags them) of a norm, in the order they are asked. What is in none is about the markup. */
const OF: [keyof typeof LOOKED, RegExp][] = [
  ['WCAG-R04', /^wcag(143|141)$/],
  ['WCAG-R08', /^wcag258$/],
  ['WCAG-R10', /^wcag1410$/],
  ['WCAG-R07', /^(wcag2(11|47)|cat\.keyboard)$/],
  ['WCAG-R09', /^wcag(134|142|144|1412|22[12]|242|31[12])$/],
  ['WCAG-R05', /^(cat\.text-alternatives|cat\.name-role-value|cat\.forms|wcag253|wcag12[12])$/],
];
/** Rules whose criterion says less than their name. */
const NAMED: Record<string, keyof typeof LOOKED> = { bypass: 'WCAG-R09', 'aria-hidden-focus': 'WCAG-R07' };

export function normOf({ rule, tags }: Pick<Found, 'rule' | 'tags'>): keyof typeof LOOKED {
  const own = NAMED[rule] ?? OF.find(([, criterion]) => tags.some((tag) => criterion.test(tag)))?.[0];
  return own ?? (/-name$/.test(rule) ? 'WCAG-R05' : 'WCAG-R06');
}
