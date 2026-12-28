import {
  Check,
  Loader2,
  Pencil,
  Play,
  Square,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { fetchVoicePreview } from "../api";
import { describeVoice, useModelCaps } from "../model-caps";
import type { VoiceOption } from "../types";
import { useUiText } from "../ui-language";
import { voiceDetail } from "../voice-label";

// Số bảng màu avatar trong global.css (.studio-voice-avatar[data-tone]).
const VOICE_TONES = 8;

/** Băm id giọng ra 0..7 để mỗi giọng luôn giữ một màu avatar. Tổng mã ký tự như
 *  trước dồn các tên gần giống nhau về cùng một màu. */
export const voiceColorIndex = (id: string): number => {
  let hash = 7;
  for (const char of id) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 2_147_483_647;
  }
  return hash % VOICE_TONES;
};

interface DeleteVoiceButtonProps {
  busy: boolean;
  disabled?: boolean;
  name: string;
  onDelete: () => void;
}

function DeleteVoiceButton({
  busy,
  disabled,
  name,
  onDelete,
}: DeleteVoiceButtonProps) {
  const tr = useUiText();

  return (
    <button
      aria-label={tr("Xoá giọng {0}", name)}
      className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-40"
      disabled={disabled}
      onClick={(e) => {
        // Nut nam trong the giong: khong de cu bam xoa cung chon luon giong do.
        e.stopPropagation();
        onDelete();
      }}
      title={tr(
        "Xoá giọng nhân bản này (chỉ xoá được giọng của mô hình đang dùng)"
      )}
      type="button"
    >
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Trash2 className="h-3.5 w-3.5" />
      )}
    </button>
  );
}

interface PreviewVoiceButtonProps {
  disabled?: boolean;
  name: string;
  onToggle: () => void;
  state: "idle" | "loading" | "playing";
}

function PreviewVoiceButton({
  disabled,
  name,
  onToggle,
  state,
}: PreviewVoiceButtonProps) {
  const tr = useUiText();

  let icon = <Play className="h-3.5 w-3.5 fill-current" />;
  if (state === "loading") {
    icon = <Loader2 className="h-3.5 w-3.5 animate-spin" />;
  } else if (state === "playing") {
    icon = <Square className="h-3 w-3 fill-current" />;
  }
  return (
    <button
      aria-label={
        state === "idle"
          ? tr("Nghe thử giọng {0}", name)
          : tr("Dừng nghe thử {0}", name)
      }
      className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors disabled:opacity-40 ${
        state === "idle"
          ? "text-muted-foreground hover:bg-secondary hover:text-brand-600 dark:hover:text-brand-400"
          : "bg-brand-500/10 text-brand-600 dark:text-brand-400"
      }`}
      disabled={disabled}
      onClick={(e) => {
        // Nút nằm trong thẻ giọng: nghe thử không được chọn luôn giọng đó.
        e.stopPropagation();
        onToggle();
      }}
      title={
        state === "loading"
          ? tr("Đang đọc mẫu (lần đầu mất vài giây)...")
          : tr("Nghe thử giọng này")
      }
      type="button"
    >
      {icon}
    </button>
  );
}

type RenameVoice = (id: string, name: string) => Promise<void>;

function RenameForm({
  voice,
  onRename,
  onClose,
  disabled,
}: {
  voice: VoiceOption;
  onRename: RenameVoice;
  onClose: () => void;
  disabled?: boolean;
}) {
  const tr = useUiText();
  const [name, setName] = useState(voice.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.select();
  }, []);
  const next = name.trim();
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || disabled || !next || next === voice.name) {
      return;
    }
    setBusy(true);
    try {
      await onRename(voice.id, next);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không lưu được tên giọng.");
      setBusy(false);
    }
  };
  return (
    <form
      className="flex flex-col gap-1 rounded-lg border border-primary p-2"
      onSubmit={save}
    >
      <div className="flex items-center gap-1">
        <input
          aria-label={tr("Tên giọng mới")}
          className="min-w-0 flex-1 rounded border border-border bg-background px-2 py-1 text-foreground text-sm"
          disabled={busy || disabled}
          maxLength={200}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && !busy) {
              onClose();
            }
          }}
          ref={input}
          value={name}
        />
        <button
          aria-label={tr("Lưu")}
          className="rounded p-1 text-primary disabled:opacity-40"
          disabled={busy || disabled || !next || next === voice.name}
          title={tr("Lưu")}
          type="submit"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Check className="h-4 w-4" />
          )}
        </button>
        <button
          aria-label={tr("Huỷ")}
          className="rounded p-1 text-muted-foreground"
          disabled={busy}
          onClick={onClose}
          title={tr("Huỷ")}
          type="button"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {error && (
        <span className="text-rose-500 text-xs" role="alert">
          {tr(error)}
        </span>
      )}
    </form>
  );
}

interface VoiceSelectorProps {
  /** Có thì hiện nút nghe thử trên từng giọng. */
  apiUrl?: string;
  disabled?: boolean;
  onCloneVoice?: () => void;
  /** Xoá giọng nhân bản đã lưu; không truyền thì không hiện nút xoá. */
  onDeleteVoice?: (voiceId: string) => Promise<void>;
  onRenameVoice?: RenameVoice;
  onSelectVoice: (voiceId: string) => void;
  selectedVoiceId: string;
  voices: VoiceOption[];
}

export const VoiceSelector: React.FC<VoiceSelectorProps> = ({
  apiUrl,
  onCloneVoice,
  voices,
  selectedVoiceId,
  onSelectVoice,
  onDeleteVoice,
  onRenameVoice,
  disabled,
}) => {
  const tr = useUiText();

  // Giong Supertonic doc moi ngon ngu: the giong ghi ngon ngu dang chon.
  const { language, languageName, languages, setLanguage } = useModelCaps();
  // Chon tieng o "Ngon ngu van ban" thi chi hien giong Kokoro cua tieng do. Giong
  // khong gan tieng (VieNeu, Supertonic, giong nhan ban) luon hien.
  const matchesLanguage = (voice: VoiceOption) =>
    !(language && voice.language) || voice.language === language;
  // Giong va tieng phai khop nhau. Ben nao vua doi thi ben kia theo:
  // - giong doi (bam chon, giong mo san trong Cai dat): tieng theo giong;
  // - tieng doi (o "Ngon ngu van ban"): chuyen sang giong dau tien cua tieng do,
  //   khong thi bam Doc van ra giong cu.
  const lastVoiceId = useRef(selectedVoiceId);
  useEffect(() => {
    const current = voices.find((v) => v.id === selectedVoiceId);
    const voiceChanged = lastVoiceId.current !== selectedVoiceId;
    lastVoiceId.current = selectedVoiceId;
    if (!(language && current?.language) || current.language === language) {
      return;
    }
    if (voiceChanged) {
      if (languages.some((l) => l.code === current.language)) {
        setLanguage(current.language);
      }
      return;
    }
    const first = voices.find((v) => v.language === language);
    if (first) {
      onSelectVoice(first.id);
    }
  }, [
    language,
    languages,
    voices,
    selectedVoiceId,
    onSelectVoice,
    setLanguage,
  ]);
  const selectVoice = (voice: VoiceOption) => onSelectVoice(voice.id);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Nghe thử: chỉ một giọng phát tại một thời điểm.
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewState, setPreviewState] = useState<"loading" | "playing">(
    "loading"
  );
  const [previewError, setPreviewError] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);

  const stopPreview = () => {
    previewAbortRef.current?.abort();
    previewAbortRef.current = null;
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewId(null);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ dọn khi rời trang
  useEffect(() => stopPreview, []);

  // Đang tạo giọng nói chính thì dừng nghe thử để hai âm thanh không chồng nhau.
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ phản ứng theo disabled
  useEffect(() => {
    if (disabled) {
      stopPreview();
    }
  }, [disabled]);

  const togglePreview = async (voice: VoiceOption) => {
    const wasThis = previewId === voice.id;
    stopPreview();
    if (wasThis || !apiUrl) {
      return;
    }
    const controller = new AbortController();
    previewAbortRef.current = controller;
    setPreviewError(null);
    setPreviewId(voice.id);
    setPreviewState("loading");
    try {
      const blob = await fetchVoicePreview(apiUrl, voice.id, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      previewUrlRef.current = url;
      previewAudioRef.current = audio;
      audio.onended = () => {
        if (previewAudioRef.current === audio) {
          stopPreview();
        }
      };
      await audio.play();
      setPreviewState("playing");
    } catch (e) {
      if (controller.signal.aborted) {
        return;
      }
      stopPreview();
      setPreviewError(
        tr(
          'Không nghe thử được "{0}": {1}',
          voice.name,
          e instanceof Error ? e.message : String(e)
        )
      );
    }
  };

  const handleDelete = async (voice: VoiceOption) => {
    if (
      !(
        onDeleteVoice &&
        // biome-ignore lint/suspicious/noAlert: xac nhan truoc thao tac khong hoan tac
        window.confirm(
          tr(
            'Xoá giọng nhân bản "{0}"?\nThao tác này không hoàn tác được.',
            voice.name
          )
        )
      )
    ) {
      return;
    }
    setDeletingId(voice.id);
    setDeleteError(null);
    try {
      await onDeleteVoice(voice.id);
    } catch (e) {
      setDeleteError(
        tr(
          'Không xoá được "{0}": {1}',
          voice.name,
          e instanceof Error ? e.message : String(e)
        )
      );
    } finally {
      setDeletingId(null);
    }
  };
  // Tách khỏi vòng map để giữ độ phức tạp của component trong ngưỡng lint.
  const renderActions = (voice: VoiceOption, isSelected: boolean) => (
    <div className="flex items-center gap-1.5">
      {apiUrl && (
        <PreviewVoiceButton
          disabled={disabled}
          name={voice.name}
          onToggle={() => togglePreview(voice)}
          state={previewId === voice.id ? previewState : "idle"}
        />
      )}
      {onRenameVoice && voice.isCloned && (
        <button
          aria-label={tr("Đổi tên giọng {0}", voice.name)}
          className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-primary disabled:opacity-40"
          disabled={disabled || deletingId !== null}
          onClick={() => {
            stopPreview();
            setEditingId(voice.id);
          }}
          title={tr("Đổi tên giọng {0}", voice.name)}
          type="button"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      )}
      {onDeleteVoice && voice.isCloned && (
        <DeleteVoiceButton
          busy={deletingId === voice.id}
          disabled={disabled || deletingId !== null}
          name={voice.name}
          onDelete={() => handleDelete(voice)}
        />
      )}
      {isSelected && (
        <div className="zoom-in-50 flex h-4.5 w-4.5 animate-in items-center justify-center rounded-full bg-brand-600 text-white shadow-xs">
          <Check className="h-3 w-3 stroke-[3]" />
        </div>
      )}
    </div>
  );

  const [filterGender, setFilterGender] = useState<
    "all" | "female" | "male" | "cloned"
  >("all");

  const filteredVoices = voices.filter((v) => {
    if (!matchesLanguage(v)) {
      return false;
    }
    if (filterGender === "cloned") {
      return v.isCloned;
    }
    if (filterGender === "female") {
      return v.gender === "female";
    }
    if (filterGender === "male") {
      return v.gender === "male";
    }
    return true;
  });

  const selectedRowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Chỉ cuộn danh sách giọng, tránh kéo ô soạn thảo ra khỏi màn hình hẹp.
    const row = selectedRowRef.current;
    const list = row?.parentElement;
    if (!(selectedVoiceId && filterGender && row && list)) {
      return;
    }
    const item = row.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    if (item.top < bounds.top) {
      list.scrollTop += item.top - bounds.top;
    } else if (item.bottom > bounds.bottom) {
      list.scrollTop += item.bottom - bounds.bottom;
    }
  }, [selectedVoiceId, filterGender]);

  return (
    <div className="studio-voice-selector flex h-full flex-col">
      <div className="studio-voice-heading">
        <h2>{tr("Giọng đọc")}</h2>
        {onCloneVoice && (
          <button
            className="text-primary text-xs"
            onClick={onCloneVoice}
            type="button"
          >
            {tr("+ Nhân bản giọng")}
          </button>
        )}
      </div>
      <fieldset
        aria-label={tr("Lọc giọng đọc")}
        className="studio-voice-filter"
      >
        {(
          [
            { value: "all", label: tr("Tất cả") },
            { value: "male", label: tr("Nam") },
            { value: "female", label: tr("Nữ") },
            { value: "cloned", label: tr("Của tôi") },
          ] as const
        ).map((filter) => (
          <button
            aria-pressed={filterGender === filter.value}
            key={filter.value}
            onClick={() => setFilterGender(filter.value)}
            type="button"
          >
            {filter.label}
          </button>
        ))}
      </fieldset>

      {deleteError && (
        <div
          className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-rose-700 text-xs dark:text-rose-300"
          role="alert"
        >
          <span className="min-w-0 flex-1">{deleteError}</span>
          <button
            aria-label={tr("Đóng thông báo")}
            className="font-bold"
            onClick={() => setDeleteError(null)}
            type="button"
          >
            ×
          </button>
        </div>
      )}

      {previewError && (
        <div
          className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-rose-700 text-xs dark:text-rose-300"
          role="alert"
        >
          <span className="min-w-0 flex-1">{previewError}</span>
          <button
            aria-label={tr("Đóng thông báo")}
            className="font-bold"
            onClick={() => setPreviewError(null)}
            type="button"
          >
            ×
          </button>
        </div>
      )}

      {/* Danh sách giọng đọc */}
      <div className="studio-voice-list">
        {filteredVoices.length === 0 ? (
          <div className="flex h-20 flex-col items-center justify-center text-muted-foreground text-xs">
            <span>{tr("Không tìm thấy giọng đọc phù hợp")}</span>
          </div>
        ) : (
          filteredVoices.map((voice) => {
            if (onRenameVoice && voice.isCloned && editingId === voice.id) {
              return (
                <RenameForm
                  disabled={disabled}
                  key={voice.id}
                  onClose={() => setEditingId(null)}
                  onRename={onRenameVoice}
                  voice={voice}
                />
              );
            }
            const isSelected = selectedVoiceId === voice.id;

            return (
              <div
                className={`studio-voice-row ${isSelected ? "studio-voice-selected" : ""} ${disabled ? "opacity-60" : ""}`}
                key={voice.id}
                ref={isSelected ? selectedRowRef : undefined}
              >
                <button
                  aria-pressed={isSelected}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  disabled={disabled}
                  onClick={() => selectVoice(voice)}
                  type="button"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div
                      className="studio-voice-avatar"
                      data-tone={voiceColorIndex(voice.id)}
                    >
                      {voice.name
                        .split(" ")
                        .map((part) => part[0])
                        .slice(-2)
                        .join("")}
                    </div>

                    {/* Thông tin giọng */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-semibold text-[13px] text-foreground">
                          {voice.name}
                        </span>
                        {/* Vùng miền đã có ở dòng dưới; nhãn "Nam" riêng dễ đọc nhầm giới tính. */}
                        {voice.featured && (
                          <Star
                            aria-label={tr("Giọng tác giả VieNeu-TTS chọn")}
                            className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400"
                          />
                        )}
                      </div>
                      <p className="line-clamp-1 text-muted-foreground text-xs">
                        {languages.length > 0
                          ? describeVoice(voice.description ?? "", languageName)
                              .split(" · ")
                              .map((part) => tr(part))
                              .join(" · ")
                          : voiceDetail(voice, tr) || tr("Giọng đọc có sẵn")}
                      </p>
                    </div>
                  </div>
                </button>
                {renderActions(voice, isSelected)}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
