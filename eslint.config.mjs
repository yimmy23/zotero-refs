import zotero from "@zotero-plugin/eslint-config";

export default zotero({
  overrides: [
    {
      files: ["**/*.ts"],
      // Signatures that Zotero dictates have arguments we do not need.
      rules: { "@typescript-eslint/no-unused-vars": "off" },
    },
  ],
});
