import { createContext, useContext } from "react";
import { translator } from "./ui-text";

// Tách ngôn ngữ giao diện khỏi ngôn ngữ của giọng đọc gửi tới máy chủ.
export const UiTextContext = createContext(translator("vi"));

export function useUiText() {
  return useContext(UiTextContext);
}
