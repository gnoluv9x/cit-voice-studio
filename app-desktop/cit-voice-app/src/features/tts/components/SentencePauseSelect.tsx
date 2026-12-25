import { useId } from "react";
import { useUiText } from "../ui-language";
import type { UiText } from "../ui-text";
import { InfoTip } from "./InfoTip";

const PAUSES_MS = Array.from({ length: 31 }, (_, i) => i * 100);

export function sentencePauseLabel(ms: number, tr: UiText): string {
  if (ms === 0) {
    return tr("Tự động");
  }
  const seconds = (ms / 1000).toLocaleString(tr("vi-VN"), {
    minimumFractionDigits: 1,
  });
  return tr("{0} giây", seconds);
}

interface SentencePauseSelectProps {
  compact?: boolean;
  disabled?: boolean;
  onChange: (ms: number) => void;
  value: number;
}

export function SentencePauseSelect({
  compact = false,
  disabled,
  onChange,
  value,
}: SentencePauseSelectProps) {
  const tr = useUiText();
  const id = useId();
  const hint = tr(
    "Thời gian nghỉ tối thiểu khi đọc văn bản và tạo hàng loạt. Thẻ [nghỉ 2s] được ưu tiên."
  );
  return (
    <div className={compact ? "info-tip-row" : "space-y-1 py-1.5"}>
      <div
        className={
          compact
            ? "grid gap-1"
            : "flex flex-wrap items-center justify-between gap-2"
        }
      >
        <span className="flex items-center gap-1">
          <label className="font-medium text-foreground" htmlFor={id}>
            {tr("Nghỉ giữa các câu")}
          </label>
          {compact && <InfoTip label={tr("Nghỉ giữa các câu")}>{hint}</InfoTip>}
        </span>
        <select
          aria-describedby={compact ? undefined : `${id}-hint`}
          className="rounded-lg border border-border bg-background px-2 py-1.5 text-foreground tabular-nums disabled:opacity-50"
          disabled={disabled}
          id={id}
          onChange={(event) => onChange(Number(event.currentTarget.value))}
          value={value}
        >
          {PAUSES_MS.map((ms) => (
            <option key={ms} value={ms}>
              {sentencePauseLabel(ms, tr)}
            </option>
          ))}
        </select>
      </div>
      {!compact && (
        <p
          className="text-muted-foreground text-xs leading-relaxed"
          id={`${id}-hint`}
        >
          {hint}
        </p>
      )}
    </div>
  );
}
