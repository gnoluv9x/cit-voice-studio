import english from "./en.json";

export type UiLanguage = "vi" | "en";
export type UiText = (text: string, ...values: unknown[]) => string;
export const LANGUAGE_KEY = "cit_voice_ui_language";

export function uiLanguage(value: unknown): UiLanguage {
  return value === "en" ? "en" : "vi";
}

const messages = new Map<string, string>(Object.entries(english));
const placeholder = /\{(\d+)\}/g;

// Máy chủ gửi một số trạng thái kèm tên mô hình hoặc chi tiết lỗi.
const serverMessages = [
  "Đang nạp {0} từ ổ đĩa vào bộ nhớ...",
  "Đang chuẩn bị {0}, tải các file còn thiếu nếu cần...",
  "Đã sẵn sàng: {0}",
  "Không tải được mô hình: {0}",
  "Lỗi tổng hợp giọng nói: {0}",
  "Lỗi tạo hội thoại: {0}",
  "Lỗi chuyển đổi mô hình: {0}",
  "Lỗi lồng tiếng: {0}",
].map((key) => {
  const [prefix, suffix] = key.split("{0}");
  return { prefix, suffix, template: messages.get(key) ?? key };
});

function englishText(source: string) {
  const direct = messages.get(source);
  if (direct !== undefined) {
    return direct;
  }
  for (const { prefix, suffix, template } of serverMessages) {
    if (source.startsWith(prefix) && source.endsWith(suffix)) {
      const detail = source.slice(prefix.length, source.length - suffix.length);
      return template.replace("{0}", () => messages.get(detail) ?? detail);
    }
  }
  return source;
}

function makeTranslator(language: UiLanguage): UiText {
  return (source, ...values) => {
    const text = language === "en" ? englishText(source) : source;
    if (!values.length) {
      return text;
    }
    return text.replace(placeholder, (match, index) =>
      Number(index) < values.length ? String(values[Number(index)]) : match
    );
  };
}

const translations = { vi: makeTranslator("vi"), en: makeTranslator("en") };

export function translator(language: UiLanguage): UiText {
  return translations[language];
}
