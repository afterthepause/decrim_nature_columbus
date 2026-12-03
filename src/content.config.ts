import { defineCollection, type SchemaContext } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';

/*
 * Research papers and News articles are both lists of outbound-link cards.
 * To add one: append an entry to the JSON file (order in the file = order on the page)
 * and drop its image in src/assets/uploads/.
 */
const card = ({ image }: SchemaContext) =>
  z.object({
    title: z.string(),
    image: image().nullable(),
    body: z.array(z.string()).default([]), // paragraphs; may contain inline <a>, <em>, <strong>
    url: z.url(),
    linkLabel: z.string(),
  });

export const collections = {
  research: defineCollection({ loader: file('src/content/research.json'), schema: card }),
  news: defineCollection({ loader: file('src/content/news.json'), schema: card }),
};
