/** The parser's own modules, for harnesses that compile file by file. */
export function parserParts(compile, text, session) {
  const citationText = compile("src/pdf/citationText.ts", {
    "../core/text": text,
  });
  const entryLabels = compile("src/pdf/entryLabels.ts");
  const textRows = compile("src/pdf/textRows.ts", { "../core/text": text });
  return {
    "./citationText": citationText,
    "./entryLabels": entryLabels,
    "./textRows": textRows,
    "./pageReads": compile("src/pdf/pageReads.ts", {
      "./parserSession": session,
    }),
    "./pageLayout": compile("src/pdf/pageLayout.ts", {
      "./entryLabels": entryLabels,
      "./textRows": textRows,
    }),
    "./layoutEntries": compile("src/pdf/layoutEntries.ts", {
      "./citationText": citationText,
      "./entryLabels": entryLabels,
      "./textRows": textRows,
    }),
  };
}
