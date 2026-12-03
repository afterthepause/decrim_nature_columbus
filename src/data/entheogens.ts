import type { ImageMetadata } from 'astro';
import mushroom from '../assets/uploads/decriminalize-nature-columbus-mushroom-medium.png';
import cacti from '../assets/uploads/decriminalize-cacti-medium.png';
import ayahuasca from '../assets/uploads/decriminalize-nature-columbus-ayahuasca-medium.png';
import iboga from '../assets/uploads/decriminalize-nature-columbus-iboga-medium-2.png';

export type Entheogen = {
  name: string;
  image: ImageMetadata;
  imageAlt: string;
  points: string[];
  /** Decriminalize Nature national page for this plant/fungus. */
  moreInfoUrl: string;
};

export const ENTHEOGENS: Entheogen[] = [
  {
    name: 'Psilocybin Mushrooms',
    image: mushroom,
    imageAlt: 'Illustration of psilocybin mushrooms',
    points: [
      'Beneficial for Depression, Obsessive-Compulsive disorder, PTSD, Recidivism, and End of life Anxiety',
      'Respected as a safe & natural healing sacrament for millennia throughout Mexico and Central America',
      'Encourages openness, creativity, and spiritual growth',
      'Johns Hopkins: Top 5 most meaningful experience',
    ],
    moreInfoUrl: 'https://www.decriminalizenature.org/understand/entheogenic-plants/psilocybin-mushrooms/',
  },
  {
    name: 'Cacti',
    image: cacti,
    imageAlt: 'Illustration of cacti',
    points: [
      'Beneficial for the treatment of Alcoholism, Depression, Anxiety, and Substance Abuse',
      'Honored as sacred plants for thousands of years throughout the Americas',
      'Central to traditional religious and healing practices',
      'Considered a sacrament in various indigenous and syncretic religious traditions in South America',
    ],
    moreInfoUrl: 'https://www.decriminalizenature.org/understand/entheogenic-plants/cacti/',
  },
  {
    name: 'Ayahuasca',
    image: ayahuasca,
    imageAlt: 'Illustration of an ayahuasca vine',
    points: [
      'Beneficial for Depression, Substance Abuse and Addiction, Anxiety, and PTSD',
      'Over 100 indigenous groups in the Amazonian basin respect ayahuasca as a sacred “plant teacher”',
      'Ayahuasca treatment in the Brazilian prison population reduces recidivism',
      'Benefits creativity, openness, and spiritual growth.',
    ],
    moreInfoUrl: 'https://www.decriminalizenature.org/understand/entheogenic-plants/ayahuasca/',
  },
  {
    name: 'Iboga',
    image: iboga,
    imageAlt: 'Illustration of an iboga plant',
    points: [
      'Beneficial for Treatment-Resistant Opiate and Methamphetamine Addiction, PTSD, Alcoholism, and Depression',
      'Native to Central Africa through Gabon, Iboga is revered for initiatory rites of passage involving encounters with ancestors from the spirit realm',
    ],
    moreInfoUrl: 'https://www.decriminalizenature.org/understand/entheogenic-plants/iboga/',
  },
];
