// Runs in tests and in a browser alike, so nothing of Node is imported.
const { URL } = globalThis;

/**
 * OpenAlex, Crossref and Semantic Scholar, as far as Refs asks them. They
 * answer from a few papers that are known by their DOI:
 * `{ doi, title, authors, year, venue, cited, references, citedBy, related,
 * abstract, review, retracted }`. `down` holds the sources that are silent.
 */
export function net(papers, down = new Set()) {
  const works = papers.map((paper, at) => ({
    id: `W${at + 1}`,
    authors: [],
    ...paper,
  }));
  const find = (doi = "") =>
    works.find((work) => work.doi.toLowerCase() === doi.toLowerCase());
  const known = (dois = []) => dois.map(find).filter(Boolean);

  const openAlex = (work) => ({
    id: `https://openalex.org/${work.id}`,
    doi: `https://doi.org/${work.doi}`,
    title: work.title,
    publication_year: Number(work.year),
    publication_date: `${work.year}-06-01`,
    authorships: work.authors.map((name) => ({
      author: { display_name: name },
      is_corresponding: work.corresponding === name,
    })),
    cited_by_count: work.cited,
    referenced_works_count: known(work.references).length,
    is_retracted: !!work.retracted,
    primary_location: { source: { display_name: work.venue } },
    abstract_inverted_index: work.abstract && positions(work.abstract),
    referenced_works: known(work.references).map(address),
    related_works: known(work.related).map(address),
  });

  /** One work, or a page of those that a filter leaves. */
  const askOpenAlex = ({ pathname, searchParams }) => {
    const [, one] = pathname.match(/^\/works\/(.+)$/) ?? [];
    if (one) {
      const doi = decodeURIComponent(one).replace("https://doi.org/", "");
      const work = find(doi) ?? works.find(({ id }) => id === one);
      return work && openAlex(work);
    }
    const [first, ...others] = searchParams.get("filter").split(",");
    const [, kind, value] = first.match(/^([^:]+):(.*)$/s);
    let found =
      kind === "cites"
        ? known(works.find(({ id }) => id === value)?.citedBy)
        : value
            .split("|")
            .map((one) =>
              kind === "doi" ? find(one) : works.find(({ id }) => id === one),
            )
            .filter(Boolean);
    for (const filter of others) {
      const words = filter.split(":")[1].split(" ");
      found = found.filter((work) =>
        filter === "type:review"
          ? work.review
          : words.every((word) =>
              `${work.title} ${work.abstract}`.toLowerCase().includes(word),
            ),
      );
    }
    if (kind === "cites") {
      const newest = searchParams.get("sort").startsWith("publication_date");
      found.sort((a, b) =>
        newest ? b.year - a.year : (b.cited ?? 0) - (a.cited ?? 0),
      );
    }
    const size = Number(searchParams.get("per-page"));
    const from = (Number(searchParams.get("page") ?? 1) - 1) * size;
    return {
      meta: { count: found.length },
      results: found.slice(from, from + size).map(openAlex),
    };
  };

  const askCrossref = ({ pathname }) => {
    const work = find(decodeURIComponent(pathname.slice("/works/".length)));
    return (
      work && {
        message: {
          DOI: work.doi,
          title: [work.title],
          author: work.authors.map(person),
          issued: { "date-parts": [[Number(work.year)]] },
          "container-title": [work.venue],
          "is-referenced-by-count": work.cited,
          "reference-count": work.references?.length ?? 0,
          reference: known(work.references).map((ref, at) => ({
            key: `ref${at + 1}`,
            DOI: ref.doi,
            "article-title": ref.title,
            author: ref.authors[0],
            year: String(ref.year),
            "journal-title": ref.venue,
          })),
        },
      }
    );
  };

  const scholar = (work) => ({
    paperId: `s2-${work.id}`,
    externalIds: { DOI: work.doi },
    title: work.title,
    abstract: work.abstract,
    year: Number(work.year),
    authors: work.authors.map((name) => ({ name })),
    venue: work.venue,
    citationCount: work.cited,
    referenceCount: work.references?.length,
  });

  const askScholar = ({ pathname }) => {
    const [, doi, part] =
      decodeURIComponent(pathname).match(
        /\/(?:paper|forpaper)\/(?:DOI:)?(.+?)(\/citations|\/references)?$/,
      ) ?? [];
    const work = find(doi);
    if (!work) return undefined;
    if (pathname.startsWith("/recommendations"))
      return { recommendedPapers: known(work.related).map(scholar) };
    if (part === "/citations")
      return {
        data: known(work.citedBy).map((one) => ({ citingPaper: scholar(one) })),
      };
    if (part === "/references")
      return {
        data: known(work.references).map((one) => ({
          citedPaper: scholar(one),
        })),
      };
    return scholar(work);
  };

  const sources = {
    "api.openalex.org": ["openalex", askOpenAlex],
    "api.crossref.org": ["crossref", askCrossref],
    "api.semanticscholar.org": ["semanticscholar", askScholar],
  };
  return async (address) => {
    const url = new URL(address);
    const [name, ask] = sources[url.hostname] ?? [];
    // An answer that no retry can better.
    if (down.has(name)) return { status: 403 };
    const response = ask?.(url);
    return response ? { status: 200, response } : { status: 404 };
  };
}

const address = ({ id }) => `https://openalex.org/${id}`;

const person = (name) => {
  const [family, ...given] = name.split(" ").reverse();
  return { family, given: given.reverse().join(" ") };
};

/** OpenAlex keeps an abstract as its words and where they stand. */
function positions(text) {
  const found = {};
  text.split(" ").forEach((word, at) => (found[word] ??= []).push(at));
  return found;
}
