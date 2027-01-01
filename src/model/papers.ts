import { forgetCitations } from "./citations";
import { forgetReferences } from "./references";
import { forgetRelated } from "./related";

/** Items left the library: drop everything that was loaded for them. */
export function forgetPapers(removed: ReadonlySet<number>) {
  forgetReferences(removed);
  forgetCitations(removed);
  forgetRelated(removed);
}
