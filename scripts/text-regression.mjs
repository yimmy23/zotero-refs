import assert from "node:assert/strict";
import console from "node:console";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const compiled = await build({
  entryPoints: [path.join(root, "src/core/text.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  logLevel: "silent",
});
const { parseRefText, refTextToInfo } = await import(
  `data:text/javascript,${encodeURIComponent(compiled.outputFiles[0].text)}`
);
let passed = 0;
for (const [name, input, expected] of [
  [
    "PDF hyphens preserve the full DOI and its parenthesized volume",
    "doi:10.1016/s0140 ‐ 6736(21)02098 ‐ 5",
    "10.1016/s0140-6736(21)02098-5",
  ],
  [
    "a nonbreaking hyphen inside the suffix remains a hyphen",
    "doi:10.1000/abc‑def‑76. PMID:12345678",
    "10.1000/abc-def-76",
  ],
  [
    "a glued citation number is not a DOI suffix",
    "doi:10.1000/ref4 7. Writer B. Another article. doi:10.1000/ref7",
    undefined,
  ],
  [
    "a later DOI cannot corroborate a guessed suffix",
    "doi:10.1000/ref5 6. Author A. Journal. 2020; 1:10-15. doi:10.1000/ref567",
    undefined,
  ],
  [
    "next entry without DOI",
    "doi:10.1000/ref5 6. Author A. Journal. 2020; 1:10-15.",
    undefined,
  ],
  ["an empty suffix is not an identifier", "doi:10.1000/.", undefined],
  [
    "joined identifiers are ambiguous",
    "doi:10.1000/ref610.1000/ref7",
    undefined,
  ],
  [
    "outer punctuation leaves internal parentheses intact",
    "(doi:10.1000/ab(12))",
    "10.1000/ab(12)",
  ],
  [
    "a single line-wrapped DOI remains recoverable",
    "doi:10.1000/ref4 7",
    "10.1000/ref47",
  ],
  [
    "two separate complete DOIs preserve the first",
    "doi:10.1000/first. Correction. doi:10.1000/other",
    "10.1000/first",
  ],
]) {
  const ref = refTextToInfo(input);
  assert.equal(ref.identifiers.DOI, expected, name);
  assert.equal(
    ref.url,
    expected && `https://doi.org/${encodeURIComponent(expected)}`,
    name,
  );
  passed++;
  console.log(`✓ ${name}`);
}
function test(name, input, expected) {
  const result = parseRefText(input);
  for (const [key, value] of Object.entries(expected)) {
    assert.deepEqual(
      result[key],
      value,
      `${name}: ${key}\n${JSON.stringify(result)}`,
    );
  }
  passed++;
  console.log(`✓ ${name}`);
}

test(
  "A prose ending without a publication venue is not a journal",
  "Smith AB. Treatment effects. Implications for cancer. 2024.",
  { title: "Smith AB. Treatment effects. Implications for cancer. 2024." },
);
test(
  "A four-digit issue number does not replace the publication year",
  "Smith AB. Treatment effects. Journal of Medicine. 2024;20(2020):100.",
  { title: "Treatment effects", year: "2024" },
);
test(
  "AIP author, quoted title, journal, and trailing year",
  "R. W. Young, “Inharmonicity of plain wire piano strings,” J. Acoust. Soc. Am. 24, 267–273 (1952).",
  {
    authors: ["R. W. Young"],
    title: "Inharmonicity of plain wire piano strings",
    publicationVenue: "J. Acoust. Soc. Am",
    year: "1952",
  },
);

// How the manuscript of 10.1121/1.4962553 prints its list (issue #14).
for (const [author, authors] of [
  ["Smith, A. and Jones, B.", ["Smith A", "Jones B"]],
  ["Smith, A. B. and Jones, C. D.", ["Smith A. B", "Jones C. D"]],
  ["Smith, A. & Jones, B.", ["Smith A", "Jones B"]],
  ["Smith, A., Brown, C. and Jones, B.", ["Smith A", "Brown C", "Jones B"]],
  ["Ducasse, ´ E.", ["Ducasse É"]],
])
  test(
    `Author-date citation by ${author}`,
    `${author} ( 2002 ). “Frame-indifferent beam elements”, International Journal for Numerical Methods in Engineering 54 , 1775–1788.`,
    {
      authors,
      title: "Frame-indifferent beam elements",
      year: "2002",
      publicationVenue:
        "International Journal for Numerical Methods in Engineering",
    },
  );
test(
  "Two authors, without quotation marks",
  "Smith, A. and Jones, B. (2020). Treatment of cancer (the Oxford University trial). J. Clin. Oncol. 3, 20-30.",
  {
    authors: ["Smith A", "Jones B"],
    title: "Treatment of cancer (the Oxford University trial)",
    year: "2020",
    publicationVenue: "J. Clin. Oncol",
  },
);
for (const imprint of [
  "Dover Publications, New York",
  "Wiley, Chichester UK",
  "Cambridge University Press",
])
  test(
    `A book with its publisher in brackets: ${imprint}`,
    `Gelfand, I. M. and Fomin, S. V. ( 1963 ). Calculus of Variations (${imprint}).`,
    {
      authors: ["Gelfand I. M", "Fomin S. V"],
      title: "Calculus of Variations",
      year: "1963",
      publicationVenue: undefined,
    },
  );
test(
  "Brackets without a publisher don't make a book",
  "Graff, K. F. (1991). Wave motion in elastic solids (second part, revised).",
  {
    title:
      "Graff, K. F. (1991). Wave motion in elastic solids (second part, revised).",
  },
);
for (const text of [
  "A  note that nobody can tell apart",
  "[7] A note that nobody can tell apart ",
]) {
  assert.equal(refTextToInfo(text).title, text);
  passed++;
}

// The first two citations reproduce reported real-world field-boundary bugs.
// All other names/publications below are deterministic synthetic examples.
test(
  "Vancouver title precedes abbreviated venue; DOI year does not win",
  "Casal-Mouriño A, Ruano-Ravina A, Lorenzo-González M, et al. Epidemiology of stage III lung cancer: frequency, diagnostic characteristics, and survival. Transl Lung Cancer Res. 2021 Jan;10(1):506-518. doi:10.21037/tlcr.2020.03.40.",
  {
    title:
      "Epidemiology of stage III lung cancer: frequency, diagnostic characteristics, and survival",
    authors: ["Casal-Mouriño A", "Ruano-Ravina A", "Lorenzo-González M et al."],
    year: "2021",
    publicationVenue: "Transl Lung Cancer Res",
  },
);
test(
  "Comma-separated Robins citation",
  "Robins et al., 1986, A new approach to causal inference in mortality studies with a sustained exposure period—application to control of the healthy worker survivor effect., Math Model, 7, 1393",
  {
    title:
      "A new approach to causal inference in mortality studies with a sustained exposure period—application to control of the healthy worker survivor effect",
    authors: ["Robins et al."],
    year: "1986",
    publicationVenue: "Math Model",
  },
);
test(
  "A long journal cannot outrank a short title",
  "Smith AB, Jones CD. A short title. Journal of Important Medical Research. 2024;12:20–30.",
  {
    title: "A short title",
    authors: ["Smith AB", "Jones CD"],
    year: "2024",
    publicationVenue: "Journal of Important Medical Research",
  },
);
test(
  "APA initials retain author boundaries without date punctuation",
  "Brown, A. B., & Jones, C. D. (2023). Treatment effects: a randomized study. Journal of Clinical Research, 12(3), 20–30.",
  {
    title: "Treatment effects: a randomized study",
    authors: ["Brown A. B", "Jones C. D"],
    year: "2023",
    publicationVenue: "Journal of Clinical Research",
  },
);
test(
  "GB/T journal marker supports Chinese titles",
  "[12] 张三, 李四, 等. 肺癌围术期治疗的研究进展[J]. 中华肿瘤杂志, 2024, 46(2): 100-108.",
  {
    title: "肺癌围术期治疗的研究进展",
    authors: ["张三", "李四 et al."],
    year: "2024",
    publicationVenue: "中华肿瘤杂志",
  },
);
test(
  "Chinese citation needs no spaces",
  "12.张三,李四.肺癌治疗的研究进展[J].中华肿瘤杂志,2024,46(2):100-108.",
  {
    title: "肺癌治疗的研究进展",
    authors: ["张三", "李四"],
    year: "2024",
    publicationVenue: "中华肿瘤杂志",
  },
);
test(
  "Multiple title sentences remain together",
  "Smith AB, Jones CD. Treatment has changed. What next? Journal of Clinical Research. 2024;12:20–30.",
  {
    title: "Treatment has changed. What next?",
    publicationVenue: "Journal of Clinical Research",
    year: "2024",
  },
);
test(
  "Dotted journal initials remain part of venue",
  "Smith AB. Treatment effects. N. Engl. J. Med. 2024;12:20–30.",
  {
    title: "Treatment effects",
    publicationVenue: "N. Engl. J. Med",
    year: "2024",
  },
);
test(
  "Quoted full title supports embedded punctuation",
  "Smith AB, Jones CD. “Treatment, follow-up, and survival.” Journal of Clinical Research. 2024;12:20–30.",
  {
    title: "Treatment, follow-up, and survival",
    publicationVenue: "Journal of Clinical Research",
    year: "2024",
  },
);
test(
  "Internal quoted phrases are not extracted as full title",
  'Smith AB. The evolving uses of "real-world data" in medicine. Journal of Clinical Research. 2024;12:20–30.',
  {
    title: 'The evolving uses of "real-world data" in medicine',
    year: "2024",
  },
);
test(
  "Publication year at the end is recognized",
  "Smith AB. Treatment effects. Journal of Clinical Research 12:20–30 (2023).",
  {
    title: "Treatment effects",
    publicationVenue: "Journal of Clinical Research",
    year: "2023",
  },
);
test(
  "A title's historical year is retained",
  "Smith AB. How treatment changed after 1986. Journal of Clinical Research. 2024;12:20–30.",
  {
    title: "How treatment changed after 1986",
    year: "2024",
    publicationVenue: "Journal of Clinical Research",
  },
);
test(
  "DOI-only year is not a publication year",
  "Smith AB. Treatment effects. Journal of Clinical Research 12:20–30. doi:10.5555/2020.12345",
  {
    title: "Treatment effects",
    year: undefined,
  },
);
test(
  "Old publication years remain supported",
  "Smith AB. Treatment effects. Journal of Clinical Research. 1875;12:20–30.",
  {
    title: "Treatment effects",
    year: "1875",
  },
);
test(
  "Unicode surnames and particles remain intact",
  "García-López AB, van der Meer CD, O’Neill EF. Treatment effects. Journal of Clinical Research. 2024;12:20–30.",
  {
    title: "Treatment effects",
    authors: ["García-López AB", "van der Meer CD", "O’Neill EF"],
  },
);
test(
  "Initials-first author format",
  "A. B. Smith, C. D. Jones. Treatment effects. Journal of Clinical Research. 2024;12:20–30.",
  {
    title: "Treatment effects",
    authors: ["A. B. Smith", "C. D. Jones"],
  },
);
test(
  "Opening quoted phrase followed by prose remains in the full title",
  'Smith AB. "Real-world data" in medicine. Journal of Clinical Research. 2024;12:20–30.',
  { title: '"Real-world data" in medicine', year: "2024" },
);
test(
  "Quoted title with external comma is supported",
  'Smith AB. "Treatment effects", Journal of Clinical Research. 2024;12:20–30.',
  {
    title: "Treatment effects",
    year: "2024",
    publicationVenue: "Journal of Clinical Research",
  },
);
// Bibliographic strings below reproduce failures observed in the authorized
// local ten-PDF check. No PDFs, library keys, or local paths are included.
test(
  "Historical colon-delimited authors retain a multi-sentence title",
  "Peto R, Pike MC, Armitage NE, et al: Design and analysis of randomized clinical trials requiring prolonged observation of each patient. Part II. Analysis and examples. Br J Cancer 35:139, 1977",
  {
    title:
      "Design and analysis of randomized clinical trials requiring prolonged observation of each patient. Part II. Analysis and examples",
    authors: ["Peto R", "Pike MC", "Armitage NE et al."],
    year: "1977",
    publicationVenue: "Br J Cancer",
  },
);
test(
  "Nature-style spaced initials never split off their second initial",
  "Travis, W. D., Brambilla, E. & Riely, G. J. New pathologic classification of lung cancer: relevance for clinical practice and clinical trials. J. Clin. Oncol. 31 , 992–1001 (2013).",
  {
    title:
      "New pathologic classification of lung cancer: relevance for clinical practice and clinical trials",
    authors: ["Travis W. D", "Brambilla E", "Riely G. J"],
    year: "2013",
    publicationVenue: "J. Clin. Oncol",
  },
);
test(
  "Four-digit page ranges are not publication years",
  "Akhtar-Danseh, G. G., Akhtar-Danesh, N. & Finley, C. Uptake and survival effects of minimally invasive surgery for lung cancer: a population-based study. Eur. J. Surg. Oncol. 47 , 1791–1796 (2021).",
  {
    title:
      "Uptake and survival effects of minimally invasive surgery for lung cancer: a population-based study",
    year: "2021",
    publicationVenue: "Eur. J. Surg. Oncol",
  },
);
test(
  "The complete abbreviated journal remains outside the title",
  "Bucknell, N. W. et al. Avoiding toxicity with lung radiation therapy: an IASLC perspective. J. Thorac. Oncol. 17 , 961–973 (2022).",
  {
    title:
      "Avoiding toxicity with lung radiation therapy: an IASLC perspective",
    publicationVenue: "J. Thorac. Oncol",
  },
);
test(
  "A title year does not mask APA volume-page metadata",
  "Siegel, R.L., Miller, K.D., Wagle, N.S., and Jemal, A. (2023). Cancer statistics, 2023. CA Cancer J. Clin. 73 , 17–48. https://doi.org/10.3322/ caac.21763.",
  {
    title: "Cancer statistics, 2023",
    authors: ["Siegel R.L", "Miller K.D", "Wagle N.S", "Jemal A"],
    year: "2023",
    publicationVenue: "CA Cancer J. Clin",
  },
);
test(
  "An explicit research-team author may precede named APA authors",
  "National Lung Screening Trial Research Team, Aberle, D.R., Adams, A.M., Berg, C.D., Black, W.C., Clapp, J.D., Fagerstrom, R.M., Gareen, I.F., Gatsonis, C., Marcus, P.M., and Sicks, J.D. (2011). Reduced lung-cancer mortality with low-dose computed tomographic screening. N. Engl. J. Med. 365 , 395–409. https://doi.org/10.1056/NEJMoa1102873.",
  {
    title:
      "Reduced lung-cancer mortality with low-dose computed tomographic screening",
    year: "2011",
    publicationVenue: "N. Engl. J. Med",
  },
);
test(
  "An ordinary title word matching an abbreviation remains in the title",
  "Schurch, C.M., Bhate, S.S., Barlow, G.L., Phillips, D.J., Noti, L., Zlobec, I., Chu, P., Black, S., Demeter, J., McIlwain, D.R., et al. (2020). Coordinated Cellular Neighborhoods Orchestrate Antitumoral Immunity at the Colorectal Cancer Invasive Front. Cell 183 , 838. https://doi.org/10.1016/ j.cell.2020.10.021.",
  {
    title:
      "Coordinated Cellular Neighborhoods Orchestrate Antitumoral Immunity at the Colorectal Cancer Invasive Front",
    year: "2020",
    publicationVenue: "Cell",
  },
);
test(
  "An ordinal name suffix does not invalidate the author segment",
  "Hao, Y., Hao, S., Andersen-Nissen, E., Mauck, W.M., 3rd, Zheng, S., Butler, A., Lee, M.J., Wilk, A.J., Darby, C., Zager, M., et al. (2021). Integrated analysis of multimodal single-cell data. Cell 184 , 3573–3587. e29. https://doi.org/10.1016/j.cell.2021.04.048.",
  {
    title: "Integrated analysis of multimodal single-cell data",
    year: "2021",
    publicationVenue: "Cell",
  },
);
test(
  "PDF-spaced GB/T type markers and et al. are normalized",
  "Chen W , Zheng R , Baade PD , et al . Cancer statistics in China , 2015 [ J ]. CA Cancer J Clin , 2016 , 66 ( 2 ): 115 ‐ 132 . DOI : 10 . 3322 /caac . 21338 .",
  {
    title: "Cancer statistics in China, 2015",
    authors: ["Chen W", "Zheng R", "Baade PD et al."],
    year: "2016",
    publicationVenue: "CA Cancer J Clin",
  },
);
test(
  "PDF spacing between Han characters is removed from title and venue",
  "黄焰 , 张莉萍 , 侯立坤 , 等 . 非小细胞肺癌新辅助治疗后手术 切 除 标 本 的 病 理 评 估 [ J ]. 中 华 病 理 学 杂 志 , 2021 , 50 ( 7 ): 773 ‐ 778 . DOI : 10 . 3760 /cma . j . cn 112151 ‐ 20201224 ‐ 00962 .",
  {
    title: "非小细胞肺癌新辅助治疗后手术切除标本的病理评估",
    authors: ["黄焰", "张莉萍", "侯立坤 et al."],
    year: "2021",
    publicationVenue: "中华病理学杂志",
  },
);
test(
  "Unicode hyphens are valid inside an author surname",
  "Reck M , Rodríguez‐Abreu D , Robinson AG , et al . Pembrolizumab versus chemotherapy for PD‐L 1 ‐positive non‐small‐cell lung cancer [ J ]. N Engl J Med , 2016 , 375 ( 19 ): 1823 ‐ 1833 . DOI : 10 . 1056 /NEJMoa 1606774 .",
  {
    title:
      "Pembrolizumab versus chemotherapy for PD‐L 1 ‐positive non‐small‐cell lung cancer",
    authors: ["Reck M", "Rodríguez‐Abreu D", "Robinson AG et al."],
    year: "2016",
  },
);
test(
  "An explicit publication year after a DOI URL is preserved",
  "Díaz-Gay, M. et al. The mutagenic forces shaping the genomic landscape of lung cancer in never smokers. Preprint at medRxiv https://doi.org/10.1101/2024.05.15.24307318 (2024).",
  {
    title:
      "The mutagenic forces shaping the genomic landscape of lung cancer in never smokers",
    year: "2024",
    publicationVenue: "medRxiv",
  },
);
test(
  "Supplement page prefixes still locate the journal boundary",
  "Mao, L. Molecular abnormalities in lung carcinogenesis and their potential clinical implications. Lung Cancer 34 , S27–S34 (2001).",
  {
    title:
      "Molecular abnormalities in lung carcinogenesis and their potential clinical implications",
    year: "2001",
    publicationVenue: "Lung Cancer",
  },
);
test(
  "A title ending in a group letter still ends before the journal",
  "Vokes, E. E. et al. Induction chemotherapy followed by chemoradiotherapy compared with chemoradiotherapy alone for regionally advanced unresectable stage III Non-small-cell lung cancer: Cancer and Leukemia Group B. J. Clin. Oncol. 25 , 1698–1704 (2007).",
  {
    title:
      "Induction chemotherapy followed by chemoradiotherapy compared with chemoradiotherapy alone for regionally advanced unresectable stage III Non-small-cell lung cancer: Cancer and Leukemia Group B",
    year: "2007",
    publicationVenue: "J. Clin. Oncol",
  },
);
for (const raw of [
  "2024. What we learned about treatment",
  "A short title. A much longer and rather important journal name. 2024.",
  "Treatment works. Patients improved. The study began in 2024.",
  "Smith AB. Treatment effects.",
  "Smith AB. Treatment effects. doi:10.5555/2020.12345",
  "A scientific report discussing 2024 and 2025 without citation boundaries",
]) {
  test(`Ambiguous input stays intact: ${raw.slice(0, 28)}`, raw, {
    title: raw,
    authors: undefined,
    publicationVenue: undefined,
    year: undefined,
  });
}
// The same citation in the ways in which Chinese journals print it.
const CHINESE = {
  authors: ["王蔷", "郭华"],
  title: "英语阅读教学设计研究",
  year: "2017",
  publicationVenue: "英语学习",
};
for (const text of [
  "王蔷，郭华．英语阅读教学设计研究[J]．英语学习，2017(2)：19-23．",
  "[3] 王蔷，郭华．英语阅读教学设计研究［J］．英语学习，2017（2）：19－23．",
  "3．王蔷，郭华．英语阅读教学设计研究［Ｊ］．英语学习，2017，36（2）：19－23.",
  "王 蔷, 郭 华. 英语阅读教学设计研究[J]. 英语学习, 2017(2): 19-23.",
  "王 蔷，郭 华．英语阅读教学设计研究【J】．英语学习，2017(2)：19-23．",
  "王蔷、郭华. 英语阅读教学设计研究[J]. 英语学习, 2017(2): 19-23.",
  "王蔷、郭华．英语阅读教学设计研究．英语学习，2017，36(2)：19-23．",
  "王蔷、郭华。英语阅读教学设计研究［J］。英语学习，2017，36(2)：19-23。",
])
  test(`A Chinese citation printed as ${text}`, text, CHINESE);
test(
  "Full-width stops inside a journal and a title are theirs",
  "张三．面向工业4．0的教学研究[J]．课程．教材．教法，2015，35(1)：3-9．",
  {
    authors: ["张三"],
    title: "面向工业4．0的教学研究",
    year: "2015",
    publicationVenue: "课程．教材．教法",
  },
);
test(
  "More authors than the citation names",
  "王蔷，郭华，等．英语阅读教学设计研究［J］．英语学习，2017（2）：19－23．",
  { ...CHINESE, authors: ["王蔷", "郭华 et al."] },
);
for (const text of [
  "王蔷．英语阅读 教学研究，见某某文集，第19页．",
  "学生、教师与家长共同参与的研究",
]) {
  test(`Chinese input that can't be split stays intact: ${text}`, text, {
    title: text,
    authors: undefined,
  });
  // That is how everyone else knows that it has no title.
  assert.equal(refTextToInfo(text).title, text);
}
// A newspaper and a web page print the day.
for (const [input, year] of [
  ["李某. 教育工作报告[N]. 某某日报, 2020-05-30(1).", "2020"],
  ["李某．教育工作报告［N］．某某日报，2020－05－30(1)．", "2020"],
  [
    "李某. 教育工作报告[EB/OL]. (2020-05-30)[2021-06-01]. https://a.cn/2019",
    "2020",
  ],
  // Somebody looked at it on that day; nobody says when it was written.
  ["李某. 教育工作报告[EB/OL]. [2021-06-01]. https://a.cn/2019", undefined],
  [
    "Smith AB. Treatment effects [J]. Journal of Medicine, 2001-2010, 2012.",
    "2012",
  ],
])
  test(`The day of a publication: ${input}`, input, { year });
// Retain only the explicitly printed year if the remaining fields cannot
// be separated. A year in the source URL, page range or title is inert.
for (const [input, year] of [
  [
    "Trends from 1980 to 1990. J Clin Res . 2022;40(12):1301 ‐ 1311. doi:10.5555/2021.04",
    "2022",
  ],
  ["Second study. J Clin Res 2019; 40: 1880–1901.", "2019"],
  [
    "Study summary. J Res. 2021; 10(1):143 ‐ 155. doi:10.5555/id ‐ 20 ‐ 778",
    "2021",
  ],
  [
    "Study abstract. J Res. 2022;40(16 suppl):8501. doi:10.5555/abc. 014",
    "2022",
  ],
  ["Third study. Nature. 2020;12:e141. [doi:10.5555/2019.3]", "2020"],
  ["Study in 2020;40(12):1301–1311."],
  ["Archive accessed. J Clin Res. 2020;40(12):1301–1311."],
  ["Archive https://example.org/2020;40(12):1301–1311."],
  ["Sample report. doi:10.1234/2020;40(12):1301–1311."],
  ["Sample report. J Med. 2020;40:1301–1311. Another. J Res. 2021;3:1-2."],
  ["Sample report. J Med. 2020;40:1301–1311. Additional title text."],
  ["Open Archive https://archive.example.org/abs/2002.0123 (2024).", "2024"],
  ["Open Archive. https://archive.example.org/ (2024).", "2024"],
  [
    "Smith AB. Trends in 1999. Preprint at https://archive. org/ abs/2001.00123 (2020).",
    "2020",
  ],
  ["Example Group. Technical Report (Example Group, 2023).", "2023"],
  ["Data Mining. An Introduction (Example Univ., 2011).", "2011"],
  [
    "Jones, A. et al. in Research Methods Vol. 8 (eds Doe, R.) 1877–1901 (Example Associates, 2020).",
    "2020",
  ],
  [
    "Smith AB. A new method. In Proc. Annual Conference on Metadata (ABC, 2021).",
    "2021",
  ],
  [
    "A. Smith, B. Doe, Example title. J. Hist. Res.37, 1877–1901 (2019). doi:10.5555/2022.7Medline",
    "2019",
  ],
  [
    "A. Smith, B. Doe, Example title. Science241, 918– 923.e11 (2012). Medline",
    "2012",
  ],
  [
    "A. Smith, B. Doe, Example title. Nature 7, 10501 (2016). doi:10.5555/2022.7",
    "2016",
  ],
  [
    "A. Smith, B. Doe, Example title. J. Hist. Res.37, 1877–1901. doi:10.5555/2022.7Medline",
  ],
  [
    "A. Smith, B. Doe, Example title. J. Hist. Res.37, 1877–1901 (2019–2021). doi:10.5555/2022.7Medline",
  ],
  ["Archive https://archive.example.org/data/2020/guide."],
  ["Archive https://archive.example.org/archive/(2022)."],
  ["Archive https://archive.example.org/catalog?year= (2022)."],
  ["Archive https://doi.org/10.5555/ (2022)."],
  ["Study. Some Title 12, 1900–1950 (2024)."],
  ["Archive https://archive.example.org/archive (1999–2020)."],
  ["Archive https://archive.example.org/archive (accessed 2024)."],
  ["Archive retrieved from https://archive.example.org/archive (2024)."],
  ["Archive https://archive.example.org/archive (2021) (2023)."],
  ["Archive https://archive.example.org/archive (2099)."],
  ["Preprint doi:10.2004/example.2022.01."],
  ["Preprint doi:10.2004/example (2022)."],
  ["Research Methods. In conference proceedings 1877–1901."],
  ["Smith AB. A new method (2024)."],
  ["Smith AB. A history of elections (Berlin, 2023)."],
  ["Smith AB. In Proceedings of a meeting (May, 2023)."],
]) {
  test(`Unsplit citation: ${input}`, input, {
    title: input,
    authors: undefined,
    publicationVenue: undefined,
    year,
  });
  assert.equal(refTextToInfo(input).year, year);
}
// MDPI and ACS set names apart by semicolons: the comma is inside a name.
for (const [input, title, authors, year, publicationVenue] of [
  [
    "Siegel, R.L.; Miller, K.D.; Wagle, N.S.; Jemal, A. Cancer statistics, 2023. CA A Cancer J. Clin. 2023, 73, 17–48. [Google Scholar] [CrossRef]",
    "Cancer statistics, 2023",
    ["Siegel, R.L.", "Miller, K.D.", "Wagle, N.S.", "Jemal, A."],
    "2023",
    "CA A Cancer J. Clin",
  ],
  [
    "Pignon, J.-P.; Tribodet, H.; Douillard, J.-Y.; Seymour, L.; et al. Lung adjuvant cisplatin evaluation: A pooled analysis by the LACE Collaborative Group. J. Clin. Oncol. 2008, 26, 3552–3559.",
    "Lung adjuvant cisplatin evaluation: A pooled analysis by the LACE Collaborative Group",
    ["Pignon, J.-P.", "Tribodet, H.", "Douillard, J.-Y.", "Seymour, L. et al."],
    "2008",
    "J. Clin. Oncol",
  ],
  [
    "de Castro, G., Jr.; van der Berg, H.; O’Brien, M. An example of a trial. Lancet 2016, 387, 1540–1550.",
    "An example of a trial",
    ["de Castro, G., Jr.", "van der Berg, H.", "O’Brien, M."],
    "2016",
    "Lancet",
  ],
  [
    "Huang, J.; Zheng, Y.-G. Enzyme catalysis in water. J. Am. Chem. Soc. 2015, 137, 5326–5330.",
    "Enzyme catalysis in water",
    ["Huang, J.", "Zheng, Y.-G."],
    "2015",
    "J. Am. Chem. Soc",
  ],
  [
    "Thió-Henestrosa, S.; Martín-Fernández, J.A. Detailed guide to CoDaPack: A freeware compositional software. In Compositional Data Analysis in the Geosciences: From Theory to Practice; Buccianti, A., Ed.; Geological Society: London, UK, 2006; pp. 101–118.",
    "Detailed guide to CoDaPack: A freeware compositional software",
    ["Thió-Henestrosa, S.", "Martín-Fernández, J.A."],
    "2006",
    "Compositional Data Analysis in the Geosciences: From Theory to Practice",
  ],
])
  test(`Names between semicolons: ${input.slice(0, 40)}`, input, {
    title,
    authors,
    year,
    publicationVenue,
  });
// Without a printed title nothing is made up.
for (const input of [
  "Hirokawa, Y.; Morie, T.; Yamazaki, H. Bioorg. Med. Chem. Lett. 1998, 8, 619.",
  "Sharma, U. K.; Van der Eycken, E. V. Chem.–Eur. J. 2015, 21, 4908.",
  "Kato, S.; Sato, T. Tetrahedron Lett. 1998, 8, 619.",
  "Sasser, J. N.; Freckman, D. W. In Vistas on Nematology: A Commemoration; Veech, J. A., Ed.; Society of Nematologists: Maryland, 1987, p. 7.",
])
  test(`No printed title: ${input.slice(0, 40)}`, input, {
    title: input,
    authors: undefined,
    year: undefined,
    publicationVenue: undefined,
  });
console.log(`\n${passed} raw-citation regression tests passed.`);
