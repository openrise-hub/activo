import { cleanup } from "@testing-library/react";
import { overlays } from "@ui-sdk/react/overlays";
import { toast } from "@ui-sdk/react/toast";
import { afterEach } from "vitest";

declare global {
  var __UI_SDK_STRICT__: boolean | undefined;
}

globalThis.__UI_SDK_STRICT__ = true;

if (typeof window !== "undefined") {
  HTMLElement.prototype.showPopover = function showPopover(): void {};
  HTMLElement.prototype.hidePopover = function hidePopover(): void {};
  Element.prototype.getAnimations = (): Animation[] => [];
  Element.prototype.scrollIntoView = function scrollIntoView(): void {};
  Element.prototype.checkVisibility = (): boolean => true;
  Element.prototype.getClientRects = (): DOMRectList => {
    const emptyRects: DOMRect[] = [];
    const empty: DOMRectList = {
      length: 0,
      item: () => null,
      [Symbol.iterator]: () => emptyRects[Symbol.iterator](),
    };
    return empty;
  };
  document.elementFromPoint = (): Element | null => null;
  document.elementsFromPoint = (): Element[] => [];
  globalThis.ResizeObserver = class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
  document.head.append(
    Object.assign(document.createElement("style"), {
      textContent: "[popover] { display: block !important }",
    })
  );
}

afterEach(() => {
  toast.dismiss();
  for (const entry of overlays.entries()) {
    overlays.unmount(entry.id);
  }
  cleanup();
});
