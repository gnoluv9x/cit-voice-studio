export const DEFAULT_TEXT =
  "Xin chào các bạn! Chào mừng đến với CIT Voice Studio. Đây là giải pháp trí tuệ nhân tạo tổng hợp giọng nói tiếng Việt với chất lượng phòng thu 48kHz, hỗ trợ đầy đủ các tính năng: Voice Cloning, Podcast đa người nói và đọc tài liệu PDF.";
const DEFAULT_TEXT_FOREIGN =
  "Hello and welcome to CIT Voice Studio. This voice runs entirely on your computer, with no internet connection needed. Choose a language and a voice, then press the button to listen.";
const DEFAULT_TEXT_ZH =
  "你好，欢迎使用语音工作室。请选择一个声音，然后点击朗读按钮，听听这段文字的效果。";

// Khi đổi mô hình, chỉ thay đoạn mẫu nếu người dùng chưa sửa nội dung.
export function sampleForModel(
  current: string,
  firstLanguage?: string
): string {
  if (
    ![DEFAULT_TEXT, DEFAULT_TEXT_FOREIGN, DEFAULT_TEXT_ZH].includes(current)
  ) {
    return current;
  }
  if (firstLanguage === "zh") {
    return DEFAULT_TEXT_ZH;
  }
  return firstLanguage ? DEFAULT_TEXT_FOREIGN : DEFAULT_TEXT;
}
