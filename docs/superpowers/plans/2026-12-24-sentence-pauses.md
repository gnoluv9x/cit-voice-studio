# Kế hoạch triển khai khoảng nghỉ giữa các câu

> **Dành cho người triển khai** — Dùng `superpowers:executing-plans` nếu làm tuần tự hoặc `superpowers:subagent-driven-development` nếu chia việc. Đánh dấu từng bước sau khi kiểm chứng.

**Mục tiêu** là cho người dùng đặt một khoảng nghỉ tối thiểu giữa các câu trong cả bài mà không cần chèn thẻ vào từng câu.

**Kiến trúc** dùng chung bộ tách câu và bộ ghi âm thanh theo từng câu của luồng phụ đề. Khi bật tuỳ chỉnh, chỉ bù phần im lặng còn thiếu sau khi áp dụng tốc độ. Khi chọn Tự động, giữ nguyên luồng tổng hợp đang dùng.

**Công nghệ** gồm Python 3.12, FastAPI, NumPy, React, TypeScript, pytest và Node.js 20 trở lên.

**Đặc tả đề xuất** nằm ngay dưới đây. Quy tắc thẻ nghỉ hiện tại được mô tả trong [tài liệu API](../../cit-voice-studio.md).

## Trải nghiệm và phạm vi

- Trong **Cài đặt → Giọng đọc** và **Đọc văn bản → Tuỳ chọn nâng cao**, hiển thị cùng một lựa chọn **Nghỉ giữa các câu**. Bản tiếng Anh dùng **Pause between sentences**.
- Mặc định **Tự động / Automatic**. Cho chọn từ **0,1 đến 3,0 giây**, bước 0,1 giây. Gợi ý thử 0,5 giây cho lời kể và 1 giây khi luyện nghe. Lưu ngay và áp dụng từ lần tạo tiếp theo. Bản ghi cũ không thay đổi.
- Ví dụ khi chọn 0,8 giây, `你好。今天好吗？[nghỉ 2s]再见！` có một khoảng nghỉ tối thiểu 0,8 giây và một thẻ chèn 2 giây. Không tự thêm im lặng cuối bài. Nếu hai mép âm thanh đã có tổng cộng 0,1 giây lặng, chỉ cần bù 0,7 giây ở lần nghỉ đầu.
- Áp dụng cho Đọc văn bản, tài liệu chuyển sang Đọc văn bản và từng mục Tạo hàng loạt, có hoặc không xuất phụ đề. Dùng chung cho VieNeu, Supertonic và Kokoro, bao gồm v1.1-zh.
- Giữ nguyên nghỉ giữa lượt Hội thoại, lồng tiếng theo mốc SRT, nghe thử giọng, đọc thử từ điển và `/stream`. Các chế độ này có yêu cầu thời gian riêng.

## Ràng buộc chung

- API dùng `sentence_pause_ms`, giao diện và tệp tuỳ chọn dùng `sentencePauseMs`. Số nguyên từ 0 đến 3000, chia hết cho 100. Giá trị 0 hoặc thiếu trường tương ứng Tự động. Không chuyển đổi `silenceDuration` cũ thành tuỳ chọn mới vì ứng dụng từng gửi mặc định 0,2 giây dù backend chưa sử dụng khi đọc văn bản.
- `[nghỉ ...]` và `[pause ...]` luôn ưu tiên tại vị trí đặt thẻ, kể cả thẻ 0 giây. Ngắt đoạn dùng mức lớn hơn giữa giá trị đã chọn và `V3_GAP_SILENCE["para"]` (0,7 giây). Một ranh giới chỉ có một khoảng nghỉ.
- Ghi dần ra đĩa, giữ khả năng huỷ, từ điển phát âm, seed, metadata AI và hỗ trợ CPU. Không sửa văn bản gốc hay thêm phụ thuộc. Kiểm thử bằng model giả ngoại tuyến.

## Năm điểm cần kiểm tra kỹ

1. Câu ngắn tiếng Trung không có dấu cách vẫn được tách. Dấu đóng ngoặc đi cùng câu trước.
2. Không ngắt ở dấu phẩy, số thập phân hoặc giữa cụm dấu `?!`.
3. Không cộng nghỉ tự động vào thẻ, kể cả khi thẻ nằm sát xuống dòng.
4. Thay tốc độ tổng hợp không làm co giãn khoảng nghỉ. Mốc SRT theo đúng số mẫu đã ghi.
5. Cấu hình cũ vẫn cho kết quả cũ. Một lô đang tạo hoặc tạm dừng giữ nguyên thiết lập tới khi tạo lô mới.

## 1. Tách câu và xác định khoảng nghỉ

**Tệp** — `src/vieneu_utils/subtitles.py`, `tests/test_subtitles.py`.

**Giao diện** — Mở rộng `build_units(text: str, *, sentence_pause_ms: int = 0) -> list[Unit]`. Tái sử dụng `split_pauses`, `split_into_sentences` và `_NON_LATIN_STOP`.

- [x] Thêm các kiểm thử sau vào `tests/test_subtitles.py`.

```python
def test_sentence_pause_short_cjk():
    units = build_units("「好。」是吗？好！", sentence_pause_ms=800)
    assert [(u.text, u.pause_after) for u in units] == [
        ("「好。」", 0.8), ("是吗？", 0.8), ("好！", 0.0)
    ]

def test_sentence_pause_numbers_and_tags():
    units = build_units("Giá 3.5, đúng chứ?! Vâng. [nghỉ 2s]\nĐược.\nXong.", sentence_pause_ms=300)
    assert [u.text for u in units] == ["Giá 3.5, đúng chứ?!", "Vâng.", "Được.", "Xong."]
    assert [u.pause_after for u in units] == [0.3, 2.0, 0.7, 0.0]
    assert units[1].tag_pause
    assert build_units("A. [pause 0s] B.", sentence_pause_ms=800)[0].pause_after == 0
```

- [x] Chạy `uv run pytest tests/test_subtitles.py -q`. Xác nhận test mới báo thiếu tham số.
- [x] Khi khác 0, bỏ qua cả hai bước gộp câu ngắn trong `build_units`. Tính khoảng nghỉ theo quy tắc trên, giữ xử lý cuối từng đoạn thẻ. Khi bằng 0, giữ cả hai bước gộp để tránh đổi chất lượng và hiệu năng mặc định.
- [x] Chạy lại cùng `tests/test_pause_tags.py`. Tất cả phải đạt. Mốc commit dự kiến `feat(tts): support custom sentence gaps`.

## 2. Ghi âm thanh và đồng bộ phụ đề

**Tệp** — `apps/web_stream.py`, `tests/test_long_audio.py`, `tests/test_subtitles.py`, `docs/cit-voice-studio.md`.

**Giao diện** — Thêm `sentence_pause_ms: int = Field(default=0, strict=True, ge=0, le=3000, multiple_of=100)` vào `TtsGenerateReq`. `TtsToHistoryReq` kế thừa trường này. Truyền tham số có tên vào `_synthesize_to_file` và `_synthesize_with_cues_to_file`, giữ kiểu trả về cũ.

- [x] Thêm test dùng fixture `api` với model giả sinh 100 mẫu mỗi ký tự.

```python
def test_sentence_pause_audio(api):
    client, _ = api
    url = "/api/tts/generate"
    payload = {"text": "Một. Hai."}
    old = client.post(url, json=payload)
    auto = client.post(url, json={**payload, "sentence_pause_ms": 0})
    assert old.content == auto.content
    res = client.post(url, json={**payload, "sentence_pause_ms": 800})
    assert sf.info(io.BytesIO(res.content)).frames == 800 + round(SR * 0.8)
    for bad in (-100, 250, 3100, True, "500"):
        assert client.post(url, json={**payload, "sentence_pause_ms": bad}).status_code == 422
```

- [x] Thêm `test_sentence_pause_srt` dùng fixture `ws` trong `tests/test_subtitles.py`. Với `"Một. Hai."` và 800 ms, kiểm tra `assert "00:00:00,840 --> 00:00:00,880" in body["srt"]` tại `/api/tts/generate-with-subtitles`. Mỗi câu dài 4 ký tự, fixture tạo 10 ms mỗi ký tự.
- [x] Chạy `uv run pytest tests/test_long_audio.py tests/test_subtitles.py -k sentence_pause -q`. Xác nhận lỗi ở độ dài WAV và mốc SRT trước khi sửa.
- [x] Dùng chung một hàm ghi theo câu `_write_units_to_file(text, sr, infer_one, path, speed, use_dict, *, sentence_pause_ms: int, collect_cues: bool) -> tuple[int, list[Cue]]`. Nhập `Cue` từ `vieneu_utils.subtitles`. Tách phần ghi trong `_synthesize_with_cues_to_file`, dùng `build_units` ở bước 1 và `_unit_audio` hiện có. Chỉ tạo cue khi được yêu cầu. Luồng không phụ đề và 0 ms tiếp tục dùng `_text_blocks`.
- [x] Truyền giá trị tại `generate_tts`, `generate_tts_with_subtitles` và cả hai nhánh `_generate_to_history`. Không chèn thêm im lặng sau `_natural_pad`. Ghi rõ trường mới và ví dụ JSON trong tài liệu API.
- [x] Bổ sung `test_sentence_pause_history` cho `/api/tts/generate-to-history`, chạy cùng dữ liệu trên với `subtitles` bật và tắt. Đọc WAV từ `entry.audio_url`, kiểm tra `assert frames == 7200` ở 8 kHz và `assert bool(body["srt"]) == subtitles`. Trong `test_sentence_pause_speed`, giả lập `_apply_speed` trả đúng 0,5 giây tiếng mỗi câu ở tốc độ 1,5×, kiểm tra `assert samples == round(1.8 * SR)` cho hai câu và nghỉ 800 ms.
- [x] Chạy `uv run pytest tests/test_long_audio.py tests/test_subtitles.py tests/test_pause_tags.py tests/test_ai_label.py -q`. Tất cả phải đạt. Mốc commit dự kiến `feat(tts): write sentence pauses with aligned subtitles`.

## 3. Lưu tuỳ chọn và gửi đến máy chủ

**Tệp** — `apps/ui_prefs.py`, `tests/test_ui_prefs.py`. Từ đây các đường dẫn frontend tính từ `app-desktop/cit-voice-app/`. Sửa `src/features/tts/types.ts`, `src/features/tts/api.ts` và `tests/startup.test.cjs`.

**Giao diện** — Thêm `sentencePauseMs?: number` vào `AppSettings`, `UiPrefs` và tham số của `generateToHistory`, `synthesizeSpeech`, `synthesizeSpeechWithSubtitles`.

- [x] Thêm test lưu độc lập qua API tuỳ chọn.

```python
def test_sentence_pause_pref(client):
    url = "/api/ui/prefs"
    client.put(url, json={"uiLanguage": "en", "sentencePauseMs": 800})
    for value in (-100, 250, True, 3100, "500"):
        client.put(url, json={"sentencePauseMs": value})
    assert client.get(url).json() == {"uiLanguage": "en", "sentencePauseMs": 800}
    client.put(url, json={"sentencePauseMs": 0})
    assert client.get(url).json()["sentencePauseMs"] == 0
```

- [x] Trong `tests/startup.test.cjs`, dùng hàm `load` có sẵn để bắt nội dung gửi đi trước khi giải mã âm thanh.

```js
test("gửi khoảng nghỉ cho cả ba đường tạo giọng", async () => {
  let body;
  const api = load("api.ts", {
    fetch: (_, options) => {
      body = JSON.parse(options.body);
      throw new Error("đã bắt yêu cầu");
    },
  });
  for (const fn of [api.generateToHistory, api.synthesizeSpeech, api.synthesizeSpeechWithSubtitles]) {
    for (const ms of [undefined, 0, 800]) {
      const params = { text: "你好。再见！", sentencePauseMs: ms };
      await assert.rejects(fn("http://localhost", params), /đã bắt yêu cầu/);
      assert.equal(body.sentence_pause_ms, ms || undefined);
      assert.equal(body.text, params.text);
    }
  }
});
```

- [x] Chạy `uv run pytest tests/test_ui_prefs.py -q` từ gốc và `node --test tests/startup.test.cjs` từ frontend. Xác nhận hai bài mới thất bại vì trường mới bị bỏ qua.
- [x] Thêm bộ kiểm tra `type(v) is int and 0 <= v <= 3000 and v % 100 == 0` trong `_FIELDS`. Gửi `sentence_pause_ms` chỉ khi khác 0 và có giá trị. Không dùng biến toàn cục để truyền tuỳ chọn.
- [x] Chạy lại hai lệnh và `npm run typecheck`. Tất cả phải đạt. Mốc commit dự kiến `feat(settings): persist sentence pause preferences`.

## 4. Giao diện song ngữ và tạo hàng loạt

**Tệp** — Tạo `src/features/tts/components/SentencePauseSelect.tsx`. Sửa `src/features/tts/TtsStudio.tsx`, `src/features/tts/components/SettingsModal.tsx`, `src/features/tts/components/BatchTab.tsx`, `src/features/tts/en.json` và `tests/startup.test.cjs`.

**Giao diện** — `SentencePauseSelect({ value, onChange, disabled })` nhận `value: number`, `onChange: (ms: number) => void`, `disabled?: boolean`. Dùng một `<select>` có nhãn, hỗ trợ bàn phím và định dạng số theo `useUiText()`.

- [x] Bổ sung test `nhãn nghỉ giữa các câu` với `assert.equal(en("Nghỉ giữa các câu"), "Pause between sentences")` và `assert.equal(en("Tự động"), "Automatic")` trong test dịch hiện có. Chạy `node --test tests/startup.test.cjs` để xác nhận lỗi trước khi thêm bản dịch.
- [x] Hiển thị 31 lựa chọn gồm Tự động và 30 mốc thời gian. Thêm chú thích song ngữ giải thích đây là thời gian nghỉ tối thiểu và thẻ nghỉ sẽ được ưu tiên. Đặt bộ chọn cạnh `DefaultVoicePicker` và dưới `AdvancedGeneration`, dùng chung `settings.sentencePauseMs ?? 0`.
- [x] Tách callback `onSaveSettings` hiện có trong `TtsStudio` thành `saveSettings(next: AppSettings): void`. Dùng chung cho hai vị trí, lưu qua `persistUiPrefs` và bộ nhớ cục bộ. Không để phản hồi đọc cấu hình đến muộn ghi đè lựa chọn vừa đổi. Truyền giá trị vào `handleGenerateOrPlay`.
- [x] Truyền `sentencePauseMs: number` cho `BatchTab`. Chốt giá trị bằng `useState<number | null>` khi chạy lô lần đầu, dùng lại ở `generateOne` khi tiếp tục, đặt lại khi `clearResults`. Cho biết giá trị đang dùng nếu khác thiết lập mới. Không đổi hoặc xoá file đã tạo.
- [x] Từ frontend chạy `npm run check`, `npm run typecheck`, `npm test`, `npm run build`. Từ gốc chạy `uv run pytest -q`. Yêu cầu không có lỗi mới, ghi nhận riêng các test bỏ qua do thiếu GPU hoặc PyTorch.
- [x] Kiểm tra ứng dụng desktop bằng PyWebView và backend cục bộ, thử cả hai ngôn ngữ giao diện. Chọn 0,8 giây, đóng mở lại, kiểm tra hai bộ chọn khớp nhau. Thử đổi về Tự động và mở lại.
- [x] Nghe thử tiếng Việt và Kokoro v1.1-zh bằng văn bản mẫu ở đầu kế hoạch. Kiểm tra câu rất ngắn không lặp hoặc mất chữ, đo thời gian tạo cùng đoạn ở Tự động và 0,8 giây. Ghi nhận nguy cơ chậm hơn do phải gọi model theo từng câu.
- [x] Tạo lô hai mục với 800 ms, dừng sau mục đầu, đổi thành 300 ms và tiếp tục. Mục thứ hai vẫn dùng 800 ms. Xoá kết quả rồi tạo lại phải dùng 300 ms. Thử cả WAV, MP3 và xuất kèm SRT. Mốc commit dự kiến `feat(ui): add bilingual sentence pause controls`.

## Điều kiện hoàn tất

Người dùng có thể chọn một lần, nghe được khoảng nghỉ giữa các câu, tải file khớp với phụ đề và trở về nhịp đọc ban đầu bằng Tự động. Tài liệu API, kiểm thử ngoại tuyến và kết quả nghe thử được ghi nhận trong PR. Chỉ đưa các thay đổi của tính năng này vào từng commit.

## Kết quả kiểm tra ngày 24/12/2026

- Python đạt 750 bài kiểm thử. Ba bài cần PyTorch được bỏ qua. Frontend đạt 28 bài. TypeScript và bản build đạt. Biome còn 32 cảnh báo, không có lỗi.
- Đã dùng WebView2 và backend desktop cục bộ với tệp tuỳ chọn riêng. Đổi Việt/Anh, khôi phục 800 ms rồi về Tự động sau khi xoá bộ nhớ trình duyệt đều đạt. Đã dừng trước và sau khi có file đầu, tiếp tục ở 800 ms rồi tạo lô MP3 mới kèm SRT ở 300 ms.
- Đã nghe mẫu VieNeu Turbo INT8 và Kokoro v1.1-zh FP32. Cả hai đọc đủ ba câu, khoảng nghỉ đo được ở lần kiểm tra cuối là 0,8 giây. Thẻ 2 giây chèn đủ 2 giây ngoài im lặng tự nhiên của giọng.
- Trên mẫu tiếng Trung không xuất SRT, sau lượt khởi động, hai lần Tự động mất 1,41–1,68 giây. Hai lần dùng 800 ms mất 1,82–2,05 giây. Đây là số đo của một đoạn ngắn trên máy thử.
- Đợt rà soát bổ sung đã xử lý thẻ ngay trước dấu câu, dấu hỏi và dấu chấm than xen kẽ trong tiếng Trung, cùng việc dừng lô khi chưa có file nào hoàn tất.
- Các mốc commit ở trên là đề xuất. Mã nguồn đang nằm trong thư mục làm việc có sẵn thay đổi từ các tính năng trước. Chưa commit hoặc tạo PR.
