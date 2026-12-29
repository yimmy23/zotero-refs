import { ProgressWindowHelper } from "zotero-plugin-toolkit";

export interface NoticeOptions {
  window?: Window;
  closeOnClick?: boolean;
  closeTime?: number;
  /** Replace this plugin's earlier passing notices. */
  closeOtherProgressWindows?: boolean;
  /** Reports running work; a later notice must not close it. */
  ongoing?: boolean;
}

const passing = new Set<NoticeWindow>();

/**
 * Zotero's ProgressWindowSet.closeAll() closes every progress window in the
 * application: a running batch import, other plugins' windows and Zotero's
 * own. A new notice therefore replaces only this plugin's passing ones.
 */
export class NoticeWindow extends ProgressWindowHelper {
  private readonly ongoing: boolean;

  constructor(header: string, options: NoticeOptions = {}) {
    const { closeOtherProgressWindows, ongoing = false, ...rest } = options;
    super(header, { closeOnClick: true, closeTime: 5000, ...rest });
    this.ongoing = ongoing;
    // Zotero's own timer and click handler call this instance's close().
    const win = this.win as unknown as { close(): void };
    const close = win.close;
    win.close = () => {
      passing.delete(this);
      close.call(win);
    };
    if (closeOtherProgressWindows)
      for (const notice of [...passing]) notice.close();
  }

  show(closeTime?: number) {
    if (!this.ongoing) passing.add(this);
    return super.show(closeTime);
  }
}
