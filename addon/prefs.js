// Reference list behavior
pref("preLoadingPageNum", 4);
pref("autoRefresh", true);
pref("notAutoRefreshItemTypes", "book, letter, note, thesis");
pref("savePDFReferences", true);
pref("saveAPIReferences", true);

// Optional online review on manual PDF refresh. Keys live in the login manager.
pref("reviewProvider", "off");
pref("reviewModel", "");
pref("reviewEndpoint", "");
pref("reviewCLIPath", "");

// Hover popup
pref("showPopup", true);
pref("popupDelay", 233);
pref("popupRemoveDelay", 500);
// Offer translations there. The name is from when only a click did that.
pref("ctrlClickTranslate", true);
// Translate the title of a paper as soon as its card is there
pref("translateTitles", true);
// "auto", "plugin" (Translate for Zotero) or "microsoft"
pref("translateService", "auto");
// Abstracts are shown whole: as it was last chosen in a card
pref("abstractOpen", false);

// Optional Alt/Option+click split navigation; ordinary clicks stay native.
pref("clickLink", true);
pref("clickLinkCmd", "splitHorizontally");

// Citing papers
pref("citationsPageSize", 25);

// Network
pref("email", "");
// The address goes to Crossref alone until the user ticks this
pref("askUnpaywall", false);
pref("s2ApiKey", "");
pref("openAlexApiKey", "");
pref("cacheTTLHours", 168);

// CNKI (知网研学 account, only needed for CNKI reference lists)
pref("CNKI.username", "");
pref("CNKI.password", "");
pref("CNKI.token", "");
pref("rowHelpSeen", false);
// The list in the side pane shows one line of a title, whatever Zotero's density
pref("compactList", true);
// The trail page: "stars" or "arcs", as it was last looked at
pref("trailView", "stars");
// The winter surprise: on until it has come once. Zest has the same switch, and
// they go together.
pref("snow", true);
