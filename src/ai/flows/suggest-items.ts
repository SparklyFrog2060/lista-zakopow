'use server';

/**
 * @fileOverview Provides smart item suggestions for shopping lists.
 *
 * - suggestItems - A function that suggests items based on a partial input string.
 * - SuggestItemsInput - The input type for the suggestItems function.
 * - SuggestItemsOutput - The return type for the suggestItems function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestItemsInputSchema = z.object({
  partialItemName: z
    .string()
    .describe('The partial name of the item the user is typing.'),
});
export type SuggestItemsInput = z.infer<typeof SuggestItemsInputSchema>;

const SuggestItemsOutputSchema = z.object({
  suggestions: z.array(z.string()).describe('An array of suggested item names.'),
});
export type SuggestItemsOutput = z.infer<typeof SuggestItemsOutputSchema>;

export async function suggestItems(input: SuggestItemsInput): Promise<SuggestItemsOutput> {
  return suggestItemsFlow(input);
}

const suggestItemsPrompt = ai.definePrompt({
  name: 'suggestItemsPrompt',
  input: {schema: SuggestItemsInputSchema},
  output: {schema: SuggestItemsOutputSchema},
  prompt: `Jesteś asystentem listy zakupów. Biorąc pod uwagę częściową nazwę przedmiotu, zasugeruj popularne lub często kupowane produkty, które użytkownik może próbować dodać do swojej listy zakupów. Zawsze odpowiadaj w języku polskim.

Częściowa nazwa produktu: {{{partialItemName}}}

Sugestie:`,
});

const suggestItemsFlow = ai.defineFlow(
  {
    name: 'suggestItemsFlow',
    inputSchema: SuggestItemsInputSchema,
    outputSchema: SuggestItemsOutputSchema,
  },
  async input => {
    const {output} = await suggestItemsPrompt(input);
    return output!;
  }
);
