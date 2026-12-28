import { useEffect, useState } from "react";
import { fetchUiPrefs, saveUiPrefs, type UiPrefs } from "../api";
import type { VoiceOption } from "../types";
import { useUiText } from "../ui-language";

const emotions = [
  ["neutral", "Trung tính"],
  ["vui", "Vui"],
  ["buon", "Buồn"],
  ["gian", "Giận"],
  ["gap_gap", "Gấp gáp"],
  ["thi_tham", "Thì thầm"],
  ["ke_chuyen", "Kể chuyện"],
  ["kinh_di", "Kinh dị"],
  ["trang_trong", "Trang trọng"],
];

interface RustVoiceSettingsProps {
  apiUrl: string;
  disabled: boolean;
  renamedVoice?: { from: string; to: string };
  turbo: boolean;
  voices: VoiceOption[];
}

export function RustVoiceSettings({
  apiUrl,
  disabled,
  renamedVoice,
  turbo,
  voices,
}: RustVoiceSettingsProps) {
  const tr = useUiText();
  const [prefs, setPrefs] = useState<UiPrefs>();
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle"
  );
  const saving = status === "saving";
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    fetchUiPrefs(apiUrl, signal)
      .then((data) => {
        if (signal.aborted) {
          return;
        }
        setPrefs({
          rustIdle: data.rustIdle ?? 20,
          ...(turbo && {
            rustProsody: data.rustProsody ?? "auto",
            rustEmotion: data.rustEmotion ?? "neutral",
            rustStrength: data.rustStrength ?? 1,
            rustEmotionRef: data.rustEmotionRef ?? "",
            rustRefWeight: data.rustRefWeight ?? 0.35,
          }),
        });
      })
      .catch(() => {
        if (!signal.aborted) {
          setStatus("error");
        }
      });
    return () => controller.abort();
  }, [apiUrl, turbo]);

  useEffect(() => {
    if (renamedVoice) {
      setPrefs((prev) =>
        prev?.rustEmotionRef === renamedVoice.from
          ? { ...prev, rustEmotionRef: renamedVoice.to }
          : prev
      );
    }
  }, [renamedVoice]);

  // Dùng danh sách giọng hiện tại để cập nhật ngay sau khi thêm hoặc xoá giọng.
  const reference =
    voices.find((voice) => voice.id === prefs?.rustEmotionRef)?.id ?? "";
  function edit(changes: UiPrefs) {
    setStatus("idle");
    setPrefs((prev) => ({ ...prev, ...changes }));
  }
  async function save() {
    if (!prefs) {
      return;
    }
    setStatus("saving");
    try {
      await saveUiPrefs(
        apiUrl,
        turbo ? { ...prefs, rustEmotionRef: reference } : prefs
      );
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  if (!prefs) {
    return status === "error" ? (
      <p className="studio-rust-settings" role="alert">
        {tr("Không tải được tuỳ chọn VieNeu Rust.")}
      </p>
    ) : null;
  }
  return (
    <fieldset className="studio-rust-settings" disabled={saving || disabled}>
      <legend className="sr-only">{tr("Tuỳ chọn VieNeu Rust")}</legend>
      <div className="studio-rust-fields">
        <label title={tr("Giải phóng bộ nhớ khi ngừng đọc")}>
          {tr("Giải phóng bộ nhớ")}
          <select
            onChange={(e) => edit({ rustIdle: Number(e.target.value) })}
            value={prefs.rustIdle}
          >
            <option value={20}>{tr("Sau 20 giây")}</option>
            <option value={60}>{tr("Sau 1 phút")}</option>
            <option value={300}>{tr("Sau 5 phút")}</option>
            <option value={0}>{tr("Luôn giữ trong bộ nhớ")}</option>
          </select>
        </label>
        {turbo && (
          <>
            <label>
              {tr("Ngữ điệu")}
              <select
                onChange={(e) => edit({ rustProsody: e.target.value })}
                value={prefs.rustProsody}
              >
                <option value="auto">{tr("Tự động")}</option>
                <option value="expressive">{tr("Biểu cảm")}</option>
                <option value="off">{tr("Tắt")}</option>
              </select>
            </label>
            <label>
              {tr("Cảm xúc (thử nghiệm)")}
              <select
                onChange={(e) => edit({ rustEmotion: e.target.value })}
                value={prefs.rustEmotion}
              >
                {emotions.map(([value, name]) => (
                  <option key={value} value={value}>
                    {tr(name)}
                  </option>
                ))}
              </select>
            </label>
            <label title={tr("Giọng tham chiếu cảm xúc")}>
              {tr("Giọng tham chiếu")}
              <select
                onChange={(e) => edit({ rustEmotionRef: e.target.value })}
                value={reference}
              >
                <option value="">{tr("Không dùng")}</option>
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <div className="studio-rust-save">
          <span role="status">
            {status === "saved" ? tr("Đã lưu") : "VieNeu Rust"}
          </span>
          <button className="model-card-action" onClick={save} type="button">
            {tr(saving ? "Đang lưu..." : "Lưu tuỳ chọn")}
          </button>
        </div>
      </div>
      {turbo && (
        <div className="studio-rust-sliders">
          {["vui", "buon", "gian", "gap_gap"].includes(
            prefs.rustEmotion ?? ""
          ) && (
            <label>
              {tr("Cường độ cảm xúc")} · {prefs.rustStrength}
              <input
                max={2}
                min={0}
                onChange={(e) => edit({ rustStrength: Number(e.target.value) })}
                step={0.1}
                type="range"
                value={prefs.rustStrength}
              />
            </label>
          )}
          {reference && (
            <label>
              {tr("Tỷ lệ pha giọng tham chiếu")} ·{" "}
              {Math.round((prefs.rustRefWeight ?? 0.35) * 100)}%
              <input
                max={1}
                min={0}
                onChange={(e) =>
                  edit({ rustRefWeight: Number(e.target.value) })
                }
                step={0.05}
                type="range"
                value={prefs.rustRefWeight}
              />
            </label>
          )}
        </div>
      )}
      {status === "error" && (
        <p className="mt-1 text-rose-500 text-xs" role="alert">
          {tr("Không lưu được tuỳ chọn VieNeu Rust.")}
        </p>
      )}
    </fieldset>
  );
}
