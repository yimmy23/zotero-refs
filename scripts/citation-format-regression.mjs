import test from "node:test";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { build } from "esbuild";

const bundle = await build({
  entryPoints: ["src/ui/citationText.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const { formatCitationText, isEnglishGBCitation } = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].text).toString("base64")
);

const cases = [
  [
    "reported English citation uses readable GB-style display tokens",
    "LI F, YE Q, ZHANG Y, et al． Simulation research on jamming effect of helicopter airborne infrared decoy ［ C ］ / / The Eighth Symposium on Novel Photoelectronic Detection Technology and Applications． ［ S． l． ］ : SPIE, 2022 : 1284-1293．",
    "LI F, YE Q, ZHANG Y, et al. Simulation research on jamming effect of helicopter airborne infrared decoy [C]// The Eighth Symposium on Novel Photoelectronic Detection Technology and Applications. [S.l.]: SPIE, 2022: 1284-1293.",
  ],
  [
    "recognized online type mark gets the same separator",
    "Smith A. A useful dataset ［ C / OL ］ / / Data Archive． ［ s. n. ］ : 2024 : 12- 18．",
    "Smith A. A useful dataset [C/OL]// Data Archive. [s.n.]: 2024: 12- 18.",
  ],
  [
    "English fullwidth separators retain Latin word boundaries",
    "Smith A， Brown B； Example paper ［ J ］． Journal， 2024： 12-18．",
    "Smith A, Brown B; Example paper [J]. Journal, 2024: 12-18.",
  ],
  [
    "protected bracket content does not reset established citation context",
    "Alpha A． Study ［ J ］． [cohort A] Journal． 2024 : 1-2．",
    "Alpha A. Study [J]. [cohort A] Journal. 2024: 1-2.",
  ],
  [
    "the gaps between Chinese characters go, also in volume, issue and pages",
    "张 三 ， 李 四 ． 中 文 测 试 题 名 ［ J ］ ． 模 型 期 刊 ， 2015 ， 44 ( 2 ) : 419- 427．",
    "张三，李四．中文测试题名[J]．模型期刊，2015，44(2):419-427．",
  ],
  [
    "rare Chinese characters and marks of online sources",
    "中 文 𠀀 𠮷 文 [ J / OL ]，题 名 ［ EB / OL ］",
    "中文𠀀𠮷文[J/OL]，题名[EB/OL]",
  ],
  [
    "English words, hyphens in prose, units and statistics stay",
    "Author. self- protection in New York. 10 mg / kg; 95% CI 0.8 - 1.2; P < 0.05; n = 44 ( 2% )",
    "Author. self- protection in New York. 10 mg / kg; 95% CI 0.8 - 1.2; P < 0.05; n = 44 ( 2% )",
  ],
  [
    "numbers that are not the end of a citation stay",
    "Observations 2015, 44 ( 2 ) : 419- 427 mg; [ 12 ] [ m ] [ XYZ ]",
    "Observations 2015, 44 ( 2 ) : 419- 427 mg; [ 12 ] [ m ] [ XYZ ]",
  ],
  [
    "an old DOI with brackets stays behind an English citation",
    "Journal. 2020 ; 32 ( 5 - 6 ) : 314- 316. DOI:10.1234/(SICI)1234-1234(20000101)12:1<3::AID-ABC>3.0.CO;2-Z",
    "Journal. 2020;32(5-6):314-316. DOI:10.1234/(SICI)1234-1234(20000101)12:1<3::AID-ABC>3.0.CO;2-Z",
  ],
  [
    "a web address stays, whatever is in it",
    "中 文 https://example.test/中文（路径）?a=1，2&b=alpha-beta#section 中 文",
    "中文 https://example.test/中文（路径）?a=1，2&b=alpha-beta#section 中文",
  ],
  [
    "several identifiers in one line stay",
    "中 文 10.5555/Ａ（中）-1;2 www.example.test/x[J]?q=alpha-beta 中 文",
    "中文 10.5555/Ａ（中）-1;2 www.example.test/x[J]?q=alpha-beta 中文",
  ],
  [
    "wide full stops between English words",
    "MANNA A． Compact jammers ［ C ］ / / IEEE Conference",
    "MANNA A. Compact jammers [C]// IEEE Conference",
  ],
  [
    "brackets that say something else stay",
    "中 文 ［ 中 文 ABC ］ [ m ] [ XYZ ]",
    "中文 ［ 中 文 ABC ］ [ m ] [ XYZ ]",
  ],
  [
    "a statistic that looks like the end of a citation stays",
    "P = 0.05; HR 0.5 (95% CI 0.3–0.8); 5 mg / kg; n = 2024, 12: 20",
    "P = 0.05; HR 0.5 (95% CI 0.3–0.8); 5 mg / kg; n = 2024, 12: 20",
  ],
  [
    "a comparison that looks like one stays",
    "P ≈ 2024, 12 ( 2 ) : 20- 40",
    "P ≈ 2024, 12 ( 2 ) : 20- 40",
  ],
  [
    "pages with letters and a wide pair of brackets",
    "Journal. 2017， 12 （ 4 ） ： S411- S412。",
    "Journal. 2017，12（4）：S411-S412。",
  ],
  [
    "Chinese citation display remains compatible",
    "李 四．中 文 使用方 法［ J ］．示 例 期 刊，2015，44 ( 2 ) : 419- 427．",
    "李四．中文使用方法[J]．示例期刊，2015，44(2):419-427．",
  ],
];

for (const [name, raw, expected] of cases) {
  test(name, () => {
    const sourceSnapshot = raw;
    assert.equal(formatCitationText(raw), expected);
    assert.equal(formatCitationText(expected), expected, "idempotent output");
    assert.equal(raw, sourceSnapshot, "source fixture remains unchanged");
  });
}

test("recognized placeholders are compacted while wrong placeholders remain literal", () => {
  assert.equal(
    formatCitationText("A title ［ J ］． ［ S． l． ］ : SPIE, 2022 : 1-2．"),
    "A title [J]. [S.l.]: SPIE, 2022: 1-2.",
  );
  assert.equal(
    formatCitationText(
      "A title ［ J ］． ［ s. n. ］ : Publisher, 2022 : 1-2．",
    ),
    "A title [J]. [s.n.]: Publisher, 2022: 1-2.",
  );
  const wrong = "A title ［ S． L． ］ : Publisher";
  assert.equal(formatCitationText(wrong), wrong);
});

test("equation-like type mark separator stays unchanged", () => {
  const equation = "Let [C] / / x = y;";
  assert.equal(formatCitationText(equation), equation);
});

test("literal C labels in title-like prose stay unchanged", () => {
  const prose = "Effect of vitamin [C] / / placebo response in 2024．";
  assert.equal(isEnglishGBCitation(prose), false);
  assert.equal(formatCitationText(prose), prose);
});

test("English GB formatting preserves decimal full stops", () => {
  const raw =
    "Smith A． Trial result ［ J ］． P = 0．05； Journal， 2024： 12-18．";
  const expected =
    "Smith A. Trial result [J]. P = 0．05; Journal, 2024: 12-18.";
  assert.equal(isEnglishGBCitation(raw), true);
  assert.equal(formatCitationText(raw), expected);
  assert.equal(formatCitationText(expected), expected);
});

test("protected URLs and unknown brackets retain surrounding spaces", () => {
  const raw =
    "Smith A． Study ［ J ］． Available https://example.test/a．b [cohort A]． Journal， 2024： 1-2．";
  const expected =
    "Smith A. Study [J]. Available https://example.test/a．b [cohort A]. Journal, 2024: 1-2.";
  assert.equal(formatCitationText(raw), expected);
  assert.equal(formatCitationText(expected), expected);
  assert.ok(expected.includes("Available https://"));
  assert.ok(expected.includes("a．b [cohort A]. Journal"));
});

test("concise author-title citations establish English GB context", () => {
  const raw = "MANNA A． Compact jammers [C] / / IEEE Conference．";
  const expected = "MANNA A. Compact jammers [C]// IEEE Conference.";
  assert.equal(isEnglishGBCitation(raw), true);
  assert.equal(formatCitationText(raw), expected);
  assert.equal(formatCitationText(expected), expected);
});

test("arbitrary spaced placeholder stays unchanged", () => {
  const prose = "See [ S． l． ] in prose.";
  assert.equal(formatCitationText(prose), prose);
});

test("unknown brackets and protected URL/DOI payloads are byte-preserved", () => {
  const raw =
    "Lead ［ 中 文 ABC ］ [ XYZ ] https://example.test/Ａ（中）?x=1，2 DOI 10.5555/Ａ（中）．x Tail";
  const formatted = formatCitationText(raw);
  assert.equal(formatted, raw);
  assert.equal(
    formatted.match(/［ 中 文 ABC ］|\[ XYZ \]/g)?.join("|"),
    "［ 中 文 ABC ］|[ XYZ ]",
  );
  assert.match(formatted, /https:\/\/example\.test\/Ａ（中）\?x=1，2/);
  assert.match(formatted, /10\.5555\/Ａ（中）．x/);
});

test("statistical notation is unchanged and no digits or hyphens are invented", () => {
  const statistics = "P = 0.05; HR 0.5 (95% CI 0.3–0.8); n = 2024, 12: 20";
  assert.equal(formatCitationText(statistics), statistics);

  const raw = "Study 2022 : 1284-1293．";
  const displayed = formatCitationText(raw);
  assert.equal(displayed.replace(/\D/g, ""), raw.replace(/\D/g, ""));
  assert.equal(displayed.match(/[0-9-]+/g)?.join("|"), "2022|1284-1293");

  const missingRange = "Study 2022 : 1284．";
  const shownMissingRange = formatCitationText(missingRange);
  assert.equal(shownMissingRange.includes("-"), false);
  assert.equal(
    shownMissingRange.replace(/\D/g, ""),
    missingRange.replace(/\D/g, ""),
  );
});

test("formatting is idempotent across the complete fixture set", () => {
  for (const [, raw, expected] of cases) {
    assert.equal(formatCitationText(formatCitationText(raw)), expected);
  }
});
