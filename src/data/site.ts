export const SITE = {
  name: 'Decriminalize Nature Columbus',
  tagline: 'Restoring Our Root Connection to Nature.',
  url: 'https://www.decriminalizenaturecolumbus.org',
  description:
    'Decriminalize Nature Columbus is a movement of compassion, equity, cooperation, and justice, working to decriminalize entheogenic plants and fungi and provide education on responsible, safe, and meaningful access.',
} as const;

export const NAV = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/#about' },
  { label: 'Research', href: '/research/' },
  { label: 'News & Articles', href: '/news-articles/' },
  { label: 'Contact', href: '/#contact' },
] as const;

/** The national organization (decriminalizenature.org). */
export const NATIONAL = {
  name: 'Decriminalize Nature',
  url: 'https://www.decriminalizenature.org/',
  plants: 'https://www.decriminalizenature.org/understand/entheogenic-plants/',
} as const;

/** Intro video embedded on the national site's home page (Decriminalize Nature's own YouTube channel). */
export const MOVEMENT_VIDEO = {
  id: 'ywjEwxN9Nws',
  title: 'Decriminalize Nature Introduction with Stiner Bros and Solana Booth',
} as const;

export type SocialLink = { label: 'Facebook' | 'Instagram'; href: string };

/*
 * The WordPress site linked two different Facebook URLs (this vanity URL on the home page,
 * facebook.com/profile.php?id=100076308091541 in the inner-page header). The redesign has a
 * single set of social links; swap the URL here if the numeric profile is the right one.
 */
export const SOCIAL: SocialLink[] = [
  { label: 'Facebook', href: 'https://www.facebook.com/decrimnaturecolumbus' },
  { label: 'Instagram', href: 'https://www.instagram.com/dncolumbus' },
];
