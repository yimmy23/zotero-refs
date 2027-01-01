import assert from "node:assert/strict";
import { runAll, screen } from "./lib/screen.mjs";

/** Whole lists as text that is pasted somewhere else. */
const { out } = await screen({ out: "core/refExport.ts" });
const ref = (title, extras) => ({
  title,
  text: title,
  authors: ["Author"],
  identifiers: {},
  ...extras,
});

await runAll([
  [
    "a list as text has the printed numbers, or is counted",
    () => {
      const list = [ref("One"), ref("Two")];
      assert.equal(out.formatReferences(list, "text"), "[1] One\n[2] Two");
      assert.equal(
        out.formatReferences(list, "text", ({ title }) =>
          title === "Two" ? "14" : "",
        ),
        "One\n[14] Two",
      );
    },
  ],
  [
    "a title with brackets stays one link in Markdown",
    () => {
      const line = out.formatReferences(
        [
          ref("Study [phase 2]\r\nFollow-up\\results\nFinal", {
            url: "https://example.test/work(a)",
          }),
        ],
        "markdown",
      );
      assert.equal(
        line,
        "1. [Study \\[phase 2\\] Follow-up\\\\results Final](<https://example.test/work(a)>)",
      );
    },
  ],
  [
    "Markdown links lead to web pages only, if need be to that of the DOI",
    () => {
      const script = "javascript:alert(1)";
      const line = (extras) =>
        out.formatReferences([ref("Work", extras)], "markdown");
      assert.equal(line({ url: script }), "1. Work");
      assert.equal(line({ identifiers: { CNKI: script } }), "1. Work");
      assert.equal(
        line({ url: script, identifiers: { DOI: "10.1234/safe" } }),
        "1. [Work](<https://doi.org/10.1234%2Fsafe>)",
      );
    },
  ],
  [
    "nothing in a CSV can become a formula, and quotes stay inside their field",
    () => {
      const table = out.formatReferences(
        [
          ref("=SUM(1,2)", {
            authors: ["+Author"],
            year: "-2024",
            primaryVenue: "@venue",
            identifiers: { DOI: "\t10.1234/test" },
            url: "\rhttps://example.test",
            text: 'Plain "quoted", note',
          }),
        ],
        "csv",
      );
      assert.equal(
        table,
        [
          "number,title,authors,year,venue,doi,url,text",
          '1,"\'=SUM(1,2)","\'+Author","\'-2024","\'@venue","\'\t10.1234/test","\'\rhttps://example.test","Plain ""quoted"", note"',
        ].join("\n"),
      );
    },
  ],
]);
