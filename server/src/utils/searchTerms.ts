/**
 * Splits a human search query into distinct terms while preserving the words
 * themselves. Product search treats the returned terms as an AND expression,
 * so their order in the original query does not matter.
 */
export function searchTerms(input: string, maxTerms = 12): string[] {
    const seen = new Set<string>();
    const terms: string[] = [];

    for (const raw of input.normalize("NFKC").trim().split(/\s+/u)) {
        const term = raw.trim();
        if (!term) continue;

        const key = term.toLocaleLowerCase("sr-Latn");
        if (seen.has(key)) continue;

        seen.add(key);
        terms.push(term);

        if (terms.length >= maxTerms) break;
    }

    return terms;
}
