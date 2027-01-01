import { PDFReadInterrupted, type PDFReadSession } from "./parserSession";
import type { TextRun } from "./textRows";

interface PageText {
  items: TextRun[];
}

/** The part of a pdf.js page that is read here. */
export interface SourcePage {
  getTextContent(): Promise<PageText>;
}

/**
 * Page texts that are on their way. pdf.js reads in a worker, so a page asked
 * for early is read while the page before it is still being analysed. A text
 * is handed out once and then let go; that of a probed page waits until the
 * page itself is read.
 */
export class PageReads {
  private readonly started = new Map<SourcePage, Promise<PageText>>();

  constructor(private readonly session: PDFReadSession) {}

  /** Asks for a page that will probably be read next. */
  ahead(page: SourcePage) {
    let text = this.started.get(page);
    if (!text) {
      text = (async () => page.getTextContent())();
      // A failure is reported to whoever asks for the text.
      text.catch(() => {});
      this.started.set(page, text);
    }
    return text;
  }

  async probe(page: SourcePage) {
    try {
      return await this.session.wait(() => this.ahead(page), "probe-text");
    } catch (error) {
      this.started.delete(page);
      throw error;
    }
  }

  async text(page: SourcePage) {
    const early = this.started.has(page);
    try {
      return await this.session.wait(() => this.ahead(page), "page-text");
    } catch (error) {
      if (!early || error instanceof PDFReadInterrupted) throw error;
      // It failed while nobody waited for it. Now it is needed.
      return await this.session.wait(() => page.getTextContent(), "page-text");
    } finally {
      this.started.delete(page);
    }
  }

  clear() {
    this.started.clear();
  }
}
