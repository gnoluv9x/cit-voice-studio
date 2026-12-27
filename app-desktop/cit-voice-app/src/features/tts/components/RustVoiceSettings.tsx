import { useEffect, useState } from "react";
import { fetchUiPrefs, fetchVoices, saveUiPrefs, type UiPrefs } from "../api";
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
const inputStyle =
  "mt-1 block w-full rounded-lg border border-border bg-background p-2 text-foreground";

export function RustVoiceSettings({
  apiUrl,
  variant,
}: {
  apiUrl: string;
  variant: string;
}) {
  const tr = useUiText();
  const turbo = variant !== "nano";
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [prefs, setPrefs] = useState<UiPrefs>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([
      fetchUiPrefs(apiUrl, signal),
      turbo ? fetchVoices(apiUrl, signal) : [],
    ])
      .then(([data, list]) => {
        if (signal.aborted) {
          return;
        }
        setVoices(list);
        setPrefs({
          rustIdle: data.rustIdle ?? 20,
          ...(turbo && {
            rustProsody: data.rustProsody ?? "auto",
            rustEmotion: data.rustEmotion ?? "neutral",
            rustStrength: data.rustStrength ?? 1,
            rustEmotionRef: list.some((v) => v.id === data.rustEmotionRef)
              ? data.rustEmotionRef
              : "",
            rustRefWeight: data.rustRefWeight ?? 0.35,
          }),
        });
      })
      .catch(() => {
        if (!signal.aborted) {
          setMessage("Không tải được tuỳ chọn VieNeu Rust.");
        }
      });
    return () => controller.abort();
  }, [apiUrl, turbo]);

  function edit(changes: UiPrefs) {
    setMessage("");
    setPrefs((prev) => ({ ...prev, ...changes }));
  }
  async function save() {
    if (!prefs) {
      return;
    }
    setSaving(true);
    try {
      await saveUiPrefs(apiUrl, prefs);
      setMessage("Đã lưu. Áp dụng từ lần đọc tiếp theo.");
    } catch {
      setMessage("Không lưu được tuỳ chọn VieNeu Rust.");
    } finally {
      setSaving(false);
    }
  }

  if (!prefs) {
    return message ? <p role="alert">{tr(message)}</p> : null;
  }
  return (
    <fieldset
      className="rounded-xl border border-border p-3 text-sm"
      disabled={saving}
    >
      <legend className="px-1 font-semibold">
        {tr("Tuỳ chọn VieNeu Rust")}
      </legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          {tr("Giải phóng bộ nhớ khi ngừng đọc")}
          <select
            className={inputStyle}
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
                className={inputStyle}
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
                className={inputStyle}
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
            {["vui", "buon", "gian", "gap_gap"].includes(
              prefs.rustEmotion ?? ""
            ) && (
              <label>
                {tr("Cường độ cảm xúc")} · {prefs.rustStrength}
                <input
                  className="mt-3 block w-full"
                  max={2}
                  min={0}
                  onChange={(e) =>
                    edit({ rustStrength: Number(e.target.value) })
                  }
                  step={0.1}
                  type="range"
                  value={prefs.rustStrength}
                />
              </label>
            )}
            <label>
              {tr("Giọng tham chiếu cảm xúc")}
              <select
                className={inputStyle}
                onChange={(e) => edit({ rustEmotionRef: e.target.value })}
                value={prefs.rustEmotionRef}
              >
                <option value="">{tr("Không dùng")}</option>
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
            {prefs.rustEmotionRef && (
              <label>
                {tr("Tỷ lệ pha giọng tham chiếu")} ·{" "}
                {Math.round((prefs.rustRefWeight ?? 0.35) * 100)}%
                <input
                  className="mt-3 block w-full"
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
          </>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button className="model-card-action" onClick={save} type="button">
          {tr("Lưu tuỳ chọn")}
        </button>
        <span className="text-muted-foreground" role="status">
          {tr(message)}
        </span>
      </div>
    </fieldset>
  );
}
