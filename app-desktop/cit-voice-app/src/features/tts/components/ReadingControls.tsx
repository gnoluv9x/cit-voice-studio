import { RotateCcw } from "lucide-react";
import { useId, useState } from "react";
import { useUiText } from "../ui-language";
import { InfoTip } from "./InfoTip";
import { SentencePauseSelect } from "./SentencePauseSelect";

// Mốc của thanh tốc độ.
const SPEED_MIN = 0.75;
const SPEED_MAX = 1.5;
const SPEED_NORMAL = 1.0;
const SPEED_STEP = 0.05;

/** Ép về trong khoảng và làm tròn 2 chữ số. Không làm tròn thì cộng dồn 0.05 kiểu
 *  dấu phẩy động cho ra 1.0500000000000003, hiện lên ô nhập rất xấu. */
const clampSpeed = (v: number): number => {
  if (!Number.isFinite(v)) {
    return SPEED_NORMAL;
  }
  return Math.round(Math.min(SPEED_MAX, Math.max(SPEED_MIN, v)) * 100) / 100;
};

const stepSpeed = (v: number, dir: number): number =>
  clampSpeed(v + dir * SPEED_STEP);

interface ReadingControlsProps {
  disabled: boolean;
  onChangePause: (ms: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeSubtitles: (enabled: boolean) => void;
  sentencePauseMs: number;
  speed: number;
  withSubtitles: boolean;
}

export function ReadingControls({
  disabled,
  onChangePause,
  onChangeSpeed,
  onChangeSubtitles,
  sentencePauseMs,
  speed,
  withSubtitles,
}: ReadingControlsProps) {
  const tr = useUiText();
  const speedId = useId();
  const subtitleId = useId();
  // Giữ bản nháp khi đang nhập để có thể xoá số cũ rồi gõ lại.
  const [draft, setDraft] = useState<string | null>(null);
  const commitSpeed = () => {
    const value = Number.parseFloat(draft?.replace(",", ".") ?? "");
    if (Number.isFinite(value)) {
      onChangeSpeed(clampSpeed(value));
    }
    setDraft(null);
  };

  return (
    <div className="studio-reading-controls">
      <div className="studio-speed">
        <div className="flex items-center justify-between gap-1">
          <label htmlFor={speedId}>{tr("Tốc độ")}</label>
          <div className="studio-speed-buttons">
            <button
              aria-label={tr("Giảm tốc độ")}
              disabled={disabled || speed <= SPEED_MIN}
              onClick={() => onChangeSpeed(stepSpeed(speed, -1))}
              type="button"
            >
              &minus;
            </button>
            <input
              disabled={disabled}
              id={speedId}
              max={SPEED_MAX}
              min={SPEED_MIN}
              onBlur={commitSpeed}
              onChange={(event) => setDraft(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.currentTarget.blur();
                }
              }}
              step={SPEED_STEP}
              type="number"
              value={draft ?? speed.toFixed(2)}
            />
            <button
              aria-label={tr("Tăng tốc độ")}
              disabled={disabled || speed >= SPEED_MAX}
              onClick={() => onChangeSpeed(stepSpeed(speed, 1))}
              type="button"
            >
              +
            </button>
            <button
              aria-label={tr("Đặt lại tốc độ về 1×")}
              disabled={disabled || speed === SPEED_NORMAL}
              onClick={() => onChangeSpeed(SPEED_NORMAL)}
              title={tr("Đặt lại tốc độ về 1×")}
              type="button"
            >
              <RotateCcw aria-hidden="true" size={14} />
            </button>
          </div>
        </div>
        <input
          aria-label={tr("Tốc độ")}
          className="my-1.5 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-brand-500 disabled:opacity-50"
          disabled={disabled}
          max={SPEED_MAX}
          min={SPEED_MIN}
          onChange={(event) =>
            onChangeSpeed(clampSpeed(event.currentTarget.valueAsNumber))
          }
          step={SPEED_STEP}
          type="range"
          value={speed}
        />
      </div>
      <SentencePauseSelect
        compact
        disabled={disabled}
        onChange={onChangePause}
        value={sentencePauseMs}
      />
      <div className="studio-switch-row">
        <span className="flex items-center gap-1">
          <label htmlFor={subtitleId}>{tr("Kèm phụ đề .srt")}</label>
          <InfoTip label={tr("Kèm phụ đề")}>
            <strong>{tr("Tạo kèm file .srt")}</strong>
            <span>{tr("Mốc thời gian theo từng câu, để dựng video.")}</span>
            <span>{tr("Tải ở Xuất file → SRT.")}</span>
          </InfoTip>
        </span>
        <input
          checked={withSubtitles}
          className="studio-switch"
          disabled={disabled}
          id={subtitleId}
          onChange={(event) => onChangeSubtitles(event.target.checked)}
          type="checkbox"
        />
      </div>
    </div>
  );
}
