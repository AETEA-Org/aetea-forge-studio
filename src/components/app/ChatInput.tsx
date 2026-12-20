import { useState, useRef, useEffect, forwardRef, useImperativeHandle, type ReactNode } from "react";
import {
  Send, Square,
  Loader2,
  Paperclip,
  X,
  Lightbulb,
  LayoutDashboard,
  Ratio,
  Scan,
  Palette,
  Timer,
  Volume2,
  VolumeX,
  Image as ImageIcon,
  Video,
  MessageSquare,
  ChevronDown,
  SkipBack,
  SkipForward,
  Users,
  Plus,
  Sparkles,
  Check,
  Lock,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { CHAT_FILE_ACCEPT, partitionChatFiles, summarizeFileErrors } from "@/lib/chatFileValidation";
import { useToast } from "@/hooks/use-toast";
import { useStyleCards } from "@/hooks/useStyleCards";
import { useCharacters, useCreateCharacter } from "@/hooks/useCharacters";
import { listTiers, type TierOption } from "@/services/api";
import { CharacterCreateDialog } from "./CharacterCreateDialog";
import type { Character } from "@/types/api";

export type ChatMode = "brainstorm" | "campaign";
import { ConfirmVideoDialog } from "@/components/app/billing/ConfirmVideoDialog";
import { videoCreditsFor } from "@/components/app/billing/videoCost";
import { useBalance, useLocked } from "@/hooks/useBilling";
import { usePayg } from "@/hooks/useRecharges";
import { UpgradeDialog } from "@/components/app/billing/UpgradeDialog";
import { formatCredits } from "@/components/app/billing/format";

export type GenerationMode = "general" | "image" | "video";

export type GenerationOptions = {
  aspect_ratio?: string;
  image_size?: string;
  style_card_id?: string;
  resolution?: string;
  duration_seconds?: number;
  audio?: boolean;
  first_frame_asset_id?: string;
  last_frame_asset_id?: string;
  character_ids?: string[];
};

/** Image assets selectable as a video's exact opening/closing frame. */
export type FrameAsset = {
  id: string;
  file_name: string;
  view_url: string;
  mime_type: string;
};

export type ChatSendMeta = {
  generationMode?: GenerationMode;
  generationOptions?: GenerationOptions;
  /** How much intelligence to apply to this message. */
  tier?: string;
};

interface ChatInputProps {
  onSend: (message: string, files?: File[], meta?: ChatSendMeta) => void;
  isStreaming: boolean;
  /** Stop the run in progress. When given, the send button becomes the stop
   *  control while streaming, which is where people look for it. */
  onStop?: () => void;
  disabled?: boolean;
  /** When provided, shows mode toggle (icon + label) and uses this as current mode */
  mode?: ChatMode;
  onModeToggle?: () => void;
  /** When provided, shows the intelligence picker. The code currently chosen —
   *  a tier code or "auto". Changing it applies from the next message on, so a
   *  conversation can move between tiers as often as it likes. */
  tier?: string;
  onTierChange?: (tier: string) => void;
  /** Max height (px) for textarea before scrolling. Default 120. Use 200+ for chat view. */
  textareaMaxHeight?: number;
  /** When set, display this message in the textarea and optionally animate it. Parent clears when send starts. */
  prefillMessage?: string | null;
  /** Called when prefill is done (after typewriter or instant delay) so parent can trigger send. */
  onPrefillComplete?: () => void;
  /** How to display prefill: instant (brief pause) or typewriter (char-by-char). Default instant. */
  prefillMode?: "instant" | "typewriter";
  /** Optional custom placeholder for chat textarea. */
  inputPlaceholder?: string;
  /** Visual style variant for container. */
  variant?: "default" | "floating";
  /** Task-canvas only: General / Image / Video mode switch + option pickers. */
  enableGenerationModes?: boolean;
  /** Task-canvas only: images offered as a video's first/last frame. */
  frameAssets?: FrameAsset[];
  /**
   * The message this composer is rewinding to, if any: its text is taken as the
   * starting point and a notice sits above the field saying what sending will
   * replace.
   *
   * Rewriting a message happens here rather than inside the bubble because
   * everything a turn needs is already here — the attachments, the generation
   * mode and its pickers, the selected reference cards, the tier. A rewound
   * turn is an ordinary turn, so it keeps all of them.
   */
  rewind?: {
    /** Which message is armed. Seeding keys on this rather than on the text:
     *  two different messages can say the same thing, and re-arming the same
     *  one after typing over it has to seed again. */
    messageId: string;
    /** What was said, used to seed the field once per armed rewind. */
    text: string;
    /** How many messages sending will replace, including this one. */
    replacingCount: number;
    /** Extra line of notice, e.g. that generated files stay on the canvas. */
    note?: string;
    onCancel: () => void;
  } | null;
}

export interface ChatInputHandle {
  /** Append validated files (same as picking via paperclip). */
  addFiles: (files: File[]) => void;
  /** Restore an editable draft without sending it. */
  setDraft: (text: string) => void;
  focus: () => void;
  restoreDraft: (text: string, attachments?: File[], meta?: ChatSendMeta) => boolean;
}

const PREFILL_INSTANT_DELAY_MS = 180;
const PREFILL_TYPEWRITER_INTERVAL_MS = 20;

const IMAGE_ASPECTS = ["1:1", "2:3", "3:2", "3:4", "4:3", "9:16", "16:9", "21:9"];
const IMAGE_SIZES = ["1K", "2K", "4K"];
const VIDEO_ASPECTS = ["16:9", "9:16", "1:1"];
const VIDEO_RESOLUTIONS = ["720p", "1080p", "4k"];
const VIDEO_DURATIONS = [5, 10, 15, 30, 45, 60];

const GENERATION_MODE_META: Record<
  GenerationMode,
  { label: string; icon: LucideIcon }
> = {
  general: { label: "General", icon: MessageSquare },
  image: { label: "Image", icon: ImageIcon },
  video: { label: "Video", icon: Video },
};

function OptionChip({
  label,
  active,
  onClick,
  disabled,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "rounded-md px-2 py-1 text-[11px] border transition-colors",
        active
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-muted/40 text-muted-foreground border-border hover:text-foreground"
      )}
    >
      {label}
    </button>
  );
}

function StyleCardPicker({
  cards,
  selectedId,
  disabled,
  onToggle,
}: {
  cards: { id: string; name: string; preview_url: string | null }[];
  selectedId?: string;
  disabled?: boolean;
  onToggle: (id: string) => void;
}) {
  if (cards.length === 0) {
    return <p className="text-xs text-muted-foreground py-2">No style cards</p>;
  }
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {cards.map((card) => {
        const active = selectedId === card.id;
        const label = card.name || card.id.slice(0, 8);
        return (
          <button
            key={card.id}
            type="button"
            disabled={disabled}
            title={label}
            onClick={() => onToggle(card.id)}
            className={cn(
              "relative aspect-square rounded-md border overflow-hidden transition-colors",
              active
                ? "border-primary ring-2 ring-primary/30"
                : "border-border hover:border-primary/50"
            )}
          >
            {card.preview_url ? (
              <img
                src={card.preview_url}
                alt={label}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full bg-muted flex items-center justify-center px-1">
                <span className="text-[10px] text-muted-foreground text-center line-clamp-2">
                  {label}
                </span>
              </div>
            )}
            <span className="absolute inset-x-0 bottom-0 bg-background/80 px-1 py-0.5 text-[9px] truncate text-center">
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function FramePicker({
  assets,
  selectedId,
  disabled,
  onToggle,
}: {
  assets: FrameAsset[];
  selectedId?: string;
  disabled?: boolean;
  onToggle: (id: string) => void;
}) {
  if (assets.length === 0) {
    return (
      <p className="text-xs text-muted-foreground py-2">
        No images in this chat yet
      </p>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {assets.map((asset) => {
        const active = selectedId === asset.id;
        const label = asset.file_name || asset.id.slice(0, 8);
        return (
          <button
            key={asset.id}
            type="button"
            disabled={disabled}
            title={label}
            onClick={() => onToggle(asset.id)}
            className={cn(
              "relative aspect-square rounded-md border overflow-hidden transition-colors",
              active
                ? "border-primary ring-2 ring-primary/30"
                : "border-border hover:border-primary/50"
            )}
          >
            <img
              src={asset.view_url}
              alt={label}
              className="h-full w-full object-cover"
            />
            <span className="absolute inset-x-0 bottom-0 bg-background/80 px-1 py-0.5 text-[9px] truncate text-center">
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function CharacterPicker({
  characters,
  selectedIds,
  disabled,
  onToggle,
  onCreate,
}: {
  characters: Character[];
  selectedIds: string[];
  disabled?: boolean;
  onToggle: (id: string) => void;
  onCreate: () => void;
}) {
  return (
    <div className="space-y-1.5">
      {characters.length === 0 ? (
        <p className="text-xs text-muted-foreground py-1">
          No characters yet
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-1.5">
          {characters.map((character) => {
            const active = selectedIds.includes(character.id);
            const ready = character.status === "ready";
            const label = character.name || character.id.slice(0, 8);
            const title = ready
              ? `${label} — ${character.description}`
              : character.status === "pending"
                ? `${label} — still preparing`
                : `${label} — ${character.status_message || "could not be prepared"}`;
            return (
              <button
                key={character.id}
                type="button"
                disabled={disabled || !ready}
                title={title}
                onClick={() => onToggle(character.id)}
                className={cn(
                  "relative aspect-square rounded-md border overflow-hidden transition-colors",
                  active
                    ? "border-primary ring-2 ring-primary/30"
                    : "border-border hover:border-primary/50",
                  !ready && "opacity-50"
                )}
              >
                {character.preview_url ? (
                  <img
                    src={character.preview_url}
                    alt={label}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-muted flex items-center justify-center px-1">
                    <span className="text-[10px] text-muted-foreground text-center line-clamp-2">
                      {label}
                    </span>
                  </div>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-background/80 px-1 py-0.5 text-[9px] truncate text-center">
                  {character.status === "pending" ? `${label}…` : label}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-full h-7 justify-start text-xs"
        disabled={disabled}
        onClick={onCreate}
      >
        <Plus className="h-3.5 w-3.5 mr-1.5" />
        New character
      </Button>
    </div>
  );
}

function IconTipButton({
  tip,
  disabled,
  onClick,
  active,
  children,
  className,
}: {
  tip: string;
  disabled?: boolean;
  onClick?: () => void;
  active?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={disabled}
          onClick={onClick}
          className={cn(
            "h-7 w-7",
            active && "bg-primary/15 text-primary",
            className
          )}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">{tip}</TooltipContent>
    </Tooltip>
  );
}

/** The intelligence picker: Auto, then cheapest to dearest.
 *
 *  Options come from the backend rather than a list here. That is not
 *  convenience — it is the boundary a model id must never cross, and a
 *  hardcoded list is exactly how one would eventually leak into the product.
 */
export function TierPicker({
  tier,
  onChange,
  disabled,
}: {
  tier: string;
  onChange: (code: string) => void;
  disabled: boolean;
}) {
  const [options, setOptions] = useState<TierOption[]>([]);
  // Max is not included on free credits (AETEA-AI#146); a plan unlocks it. It stays in
  // the list, locked, so people can see what a plan adds; choosing it opens
  // the plans instead of changing the tier.
  const maxLocked = useLocked("max");
  const payg = usePayg();
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    listTiers()
      .then((found) => {
        if (alive) setOptions(found);
      })
      // The composer must still work if this fails; the picker just does not
      // appear, and the turn runs on whatever the chat is already set to.
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (options.length === 0) return null;
  // A tier the backend does not offer must not render as the first option. It did,
  // and that is how a reset to Auto looked exactly like a deliberate choice of Auto
  // — the picker read "Auto" while the turn ran on whatever Auto picked, and nobody
  // could see the difference. Fall back so the composer still works, but say so.
  const matched = options.find((o) => o.code === tier);
  if (!matched && import.meta.env.DEV) {
    console.warn(`[TierPicker] unknown tier ${JSON.stringify(tier)}; showing ${options[0]?.code}`);
  }
  const current = matched ?? options[0];
  const unknown = !matched;

  return (
    <>
    <UpgradeDialog feature="AETEA Max" open={upgradeOpen} onOpenChange={setUpgradeOpen} />
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              // Carries the accent because it is the control that decides what
              // the turn costs. The label stays visible down to the narrowest
              // surface; which model is answering is not a detail to hide.
              className="h-8 shrink-0 gap-1.5 rounded-lg px-2 text-primary hover:bg-primary/10 hover:text-primary"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="text-xs font-medium">
                {unknown ? `${current.display_name}?` : current.display_name}
              </span>
              <ChevronDown className="h-3 w-3 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="top">
          {unknown
            ? `This chat is set to "${tier}", which is not an available option. Pick one to be sure what the next turn runs on.`
            : current.description}
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="start"
        side="top"
        collisionPadding={8}
        // The copilot panel is `z-[60]` and DropdownMenuContent ships at
        // `z-50`, so in the campaign rail the panel painted straight over this
        // menu: it opened half-hidden behind its own sidebar.
        className="z-[70] w-[17rem]"
      >
        {options.map((option) => {
          const selected = option.code === current.code;
          const locked = maxLocked && option.code === MAX_TIER;
          return (
            <DropdownMenuItem
              key={option.code}
              onClick={() => (locked ? setUpgradeOpen(true) : onChange(option.code))}
              // Not `bg-accent`. In this theme `--accent` is the brand blue,
              // not the quiet grey shadcn assumes, so the selected row came out
              // as a solid blue slab and hovering any row did the same.
              className="flex flex-col items-start gap-0.5 focus:bg-muted"
            >
              <span className="flex w-full items-center gap-1.5">
                <span
                  className={cn(
                    "text-sm font-medium",
                    selected && "text-primary",
                    locked && "text-muted-foreground"
                  )}
                >
                  {option.display_name}
                </span>
                {selected && <Check className="h-3.5 w-3.5 text-primary" />}
                {locked && (
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    {payg ? "Unlocks with a recharge" : "Needs an upgrade"}
                  </span>
                )}
              </span>
              <span className="whitespace-normal text-xs leading-snug text-muted-foreground">
                {option.description}
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
    </>
  );
}

/**
 * Brainstorm / Campaign. On an account whose plan does not include Campaign
 * (AETEA-AI#146) the switch shows a lock and opens the plans instead of
 * flipping to a mode the server would refuse.
 */
function ModeToggle({
  mode,
  onToggle,
  disabled,
}: {
  mode: ChatMode;
  onToggle: () => void;
  disabled: boolean;
}) {
  const campaignLocked = useLocked("campaign");
  const payg = usePayg();
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const locked = campaignLocked && mode === "brainstorm";
  const button = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={locked ? () => setUpgradeOpen(true) : onToggle}
      disabled={disabled}
      className="h-8 shrink-0 gap-1.5 rounded-lg px-2 text-muted-foreground"
    >
      {mode === "brainstorm" ? (
        <Lightbulb className="h-3.5 w-3.5" />
      ) : (
        <LayoutDashboard className="h-3.5 w-3.5" />
      )}
      <span className="text-xs font-medium capitalize">{mode}</span>
      {locked && <Lock className="h-3 w-3 opacity-70" aria-label="Campaign is locked" />}
    </Button>
  );
  return (
    <>
      <UpgradeDialog feature="Campaign" open={upgradeOpen} onOpenChange={setUpgradeOpen} />
      {locked ? (
        <Tooltip>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent side="top">
            {payg ? "Campaign unlocks with your first recharge" : "Campaign comes with a plan"}
          </TooltipContent>
        </Tooltip>
      ) : (
        button
      )}
    </>
  );
}

/** The tier code the backend uses for AETEA Max. */
const MAX_TIER = "aetea-max";

function OptionPopover({
  tip,
  disabled,
  active,
  children,
  content,
  contentClassName,
}: {
  tip: string;
  disabled?: boolean;
  active?: boolean;
  children: ReactNode;
  content: ReactNode;
  contentClassName?: string;
}) {
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn("h-7 w-7", active && "bg-primary/15 text-primary")}
              disabled={disabled}
            >
              {children}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="top">{tip}</TooltipContent>
      </Tooltip>
      <PopoverContent className={cn("p-2", contentClassName)} align="start">
        {content}
      </PopoverContent>
    </Popover>
  );
}

export const ChatInput = forwardRef<ChatInputHandle, ChatInputProps>(function ChatInput(
  {
    onSend,
    isStreaming,
    onStop,
    disabled,
    mode,
    onModeToggle,
    tier,
    onTierChange,
    textareaMaxHeight = 120,
    prefillMessage,
    onPrefillComplete,
    prefillMode = "instant",
    inputPlaceholder = "Ask a question...",
    variant = "default",
    enableGenerationModes = false,
    frameAssets,
    rewind = null,
  },
  ref
) {
  const { toast } = useToast();
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [prefillDisplayText, setPrefillDisplayText] = useState("");
  const [generationMode, setGenerationMode] = useState<GenerationMode>("general");
  const [generationOptions, setGenerationOptions] = useState<GenerationOptions>({});
  const [confirmVideoOpen, setConfirmVideoOpen] = useState(false);
  const { data: creditBalance } = useBalance(enableGenerationModes);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadStyles =
    enableGenerationModes &&
    (generationMode === "image" || generationMode === "video");
  const { data: styleData } = useStyleCards(loadStyles ? 30 : 0);
  const styleCards = styleData?.style_cards ?? [];
  const frameOptions = (frameAssets ?? []).filter((a) =>
    a.mime_type?.startsWith("image/")
  );
  const loadCharacters = enableGenerationModes && generationMode === "video";
  const { data: characterData } = useCharacters(loadCharacters);
  const characters = characterData?.characters ?? [];
  const createCharacter = useCreateCharacter();
  const [characterDialogOpen, setCharacterDialogOpen] = useState(false);
  const selectedCharacterIds = generationOptions.character_ids ?? [];

  useImperativeHandle(ref, () => ({
    focus: () => { textareaRef.current?.focus(); },
    restoreDraft: (text: string, attachments?: File[], meta?: ChatSendMeta) => {
      requestAnimationFrame(() => textareaRef.current?.focus());
      if (message.trim()) return false;
      setMessage(text);
      if (attachments?.length) setFiles((current) => current.length ? current : attachments);
      if (meta?.generationMode) setGenerationMode(meta.generationMode);
      if (meta?.generationOptions) setGenerationOptions(meta.generationOptions);
      return true;
    },
    setDraft: (text: string) => {
      setMessage(text);
      requestAnimationFrame(() => {
        const field = textareaRef.current;
        if (!field) return;
        field.focus();
        field.setSelectionRange(text.length, text.length);
      });
    },
    addFiles: (incoming: File[]) => {
      if (!incoming.length || isStreaming || disabled) return;
      const { accepted, errors } = partitionChatFiles(incoming);
      if (errors.length > 0) {
        toast({
          title: "Some files were skipped",
          description: summarizeFileErrors(errors),
          variant: "destructive",
        });
      }
      if (accepted.length > 0) {
        setFiles((prev) => [...prev, ...accepted]);
      }
    },
  }), [isStreaming, disabled, message, toast]);

  // Seed the field the moment a rewind arms, and put the caret at the end so
  // it reads as "carry on from what you said". Keyed on the armed message, not
  // on `rewind` itself, so a re-render never clobbers what has been typed since.
  const armedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!rewind) {
      armedRef.current = null;
      return;
    }
    if (armedRef.current === rewind.messageId) return;
    armedRef.current = rewind.messageId;
    setMessage(rewind.text);
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(rewind.text.length, rewind.text.length);
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, textareaMaxHeight)}px`;
  }, [rewind, textareaMaxHeight]);

  const isPrefillActive = prefillMessage != null && prefillMessage.length > 0;
  const displayedValue = isPrefillActive ? prefillDisplayText : message;

  useEffect(() => {
    if (!prefillMessage) {
      setPrefillDisplayText("");
      return;
    }
    if (!onPrefillComplete) return;

    if (prefillMode === "instant") {
      setPrefillDisplayText(prefillMessage);
      const timer = setTimeout(() => {
        onPrefillComplete();
      }, PREFILL_INSTANT_DELAY_MS);
      return () => clearTimeout(timer);
    }

    setPrefillDisplayText("");
    let idx = 0;
    const interval = setInterval(() => {
      idx += 1;
      setPrefillDisplayText(prefillMessage.slice(0, idx));
      if (idx >= prefillMessage.length) {
        clearInterval(interval);
        onPrefillComplete();
      }
    }, PREFILL_TYPEWRITER_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [prefillMessage, prefillMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const patchOptions = (patch: Partial<GenerationOptions>) => {
    setGenerationOptions((prev) => {
      const next = { ...prev, ...patch };
      (Object.keys(patch) as (keyof GenerationOptions)[]).forEach((key) => {
        if (patch[key] === undefined) delete next[key];
      });
      return next;
    });
  };

  // A video render is the one thing here that cannot be undone, so sending is
  // split in two: `handleSubmit` decides whether to ask, and `dispatch` is the
  // send itself, reached either straight away or through the confirmation.
  const dispatch = () => {
    // The tier rides on every message, not just when the generation pickers are
    // on: it applies to any turn, on any surface.
    const meta: ChatSendMeta | undefined =
      enableGenerationModes || tier
        ? {
            ...(enableGenerationModes
              ? {
                  generationMode,
                  generationOptions:
                    Object.keys(generationOptions).length > 0
                      ? generationOptions
                      : undefined,
                }
              : {}),
            ...(tier ? { tier } : {}),
          }
        : undefined;

    onSend(message.trim(), files.length > 0 ? files : undefined, meta);
    setMessage("");
    setFiles([]);

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPrefillActive) return;
    if ((!message.trim() && files.length === 0) || isStreaming || disabled) return;

    if (enableGenerationModes && generationMode === "video") {
      setConfirmVideoOpen(true);
      return;
    }
    dispatch();
  };

  const handleFileSelect = (selectedFiles: FileList | null) => {
    if (!selectedFiles) return;

    const { accepted, errors } = partitionChatFiles(Array.from(selectedFiles));

    if (errors.length > 0) {
      toast({
        title: "Some files were skipped",
        description: summarizeFileErrors(errors),
        variant: "destructive",
      });
    }

    if (accepted.length > 0) {
      setFiles((prev) => [...prev, ...accepted]);
    }
  };

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnterInput = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!Array.from(e.dataTransfer.types || []).includes("Files")) return;
    dragDepthInputRef.current += 1;
    setIsDragging(true);
  };

  const dragDepthInputRef = useRef(0);
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthInputRef.current = Math.max(0, dragDepthInputRef.current - 1);
    if (dragDepthInputRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthInputRef.current = 0;
    setIsDragging(false);
    handleFileSelect(e.dataTransfer.files);
  };

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [message]);

  const pickerDisabled = isStreaming || disabled;
  // Only a run that can actually be stopped turns the button into a stop.
  const canStop = isStreaming && !!onStop;
  const ModeIcon = GENERATION_MODE_META[generationMode].icon;
  const modeLabel = GENERATION_MODE_META[generationMode].label;

  return (
    <div className="min-w-0 shrink-0">
    <div
      className={cn(
        // One composer surface holding the text and its controls, instead of a
        // bar with a separately bordered input sitting inside it. The ring
        // follows focus into the textarea, so the whole thing reads as the
        // field — which is what people are aiming at.
        "rounded-2xl border border-border bg-card/60 p-2 space-y-2 min-w-0 overflow-x-hidden",
        "transition-colors focus-within:border-primary/50 focus-within:bg-card",
        variant === "floating" && "bg-background/90 backdrop-blur-md shadow-2xl",
        "shrink-0",
        isDragging && "border-primary/60 bg-primary/5",
        // Armed for a rewind: the composer is about to replace part of the
        // conversation, so it stops looking like an ordinary one.
        rewind && "border-primary/50 ring-1 ring-primary/20"
      )}
      onDragEnter={handleDragEnterInput}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {rewind && (
        <div className="flex items-start gap-2 rounded-lg border border-primary/35 bg-primary/10 px-2.5 py-2 text-[11.5px] leading-snug">
          <Undo2 className="mt-px h-3.5 w-3.5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <span className="font-semibold">Rewinding to your message.</span>{" "}
            <span className="text-muted-foreground">
              {rewind.replacingCount === 1
                ? "It is greyed out until you send."
                : `${rewind.replacingCount} messages below are greyed out until you send.`}
            </span>
            {rewind.note ? (
              <span className="mt-0.5 block text-muted-foreground">{rewind.note}</span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => {
              rewind.onCancel();
              setMessage("");
            }}
            className="shrink-0 text-primary underline underline-offset-2 hover:no-underline focus:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded"
          >
            Cancel
          </button>
        </div>
      )}

      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((file, index) => (
            <div
              key={index}
              className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-muted/50 border border-border text-xs"
            >
              <Paperclip className="h-3 w-3 text-muted-foreground" />
              <span className="max-w-[150px] truncate">{file.name}</span>
              <button
                type="button"
                onClick={() => handleRemoveFile(index)}
                className="text-muted-foreground hover:text-foreground"
                disabled={isStreaming || disabled}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* A column, not a row. Every control used to sit beside the textarea and
          compete with it for width, which the narrow surfaces lost: on the
          campaign rail the text field was the part that gave way. The text now
          spans the full width and the controls have their own line beneath. */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 min-w-0">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={CHAT_FILE_ACCEPT}
          onChange={(e) => handleFileSelect(e.target.files)}
          className="hidden"
        />
        <Textarea
          ref={textareaRef}
          value={displayedValue}
          onChange={(e) => !isPrefillActive && setMessage(e.target.value)}
          placeholder={isDragging ? "Drop files here..." : inputPlaceholder}
          disabled={disabled}
          readOnly={isPrefillActive}
          className={cn(
            "min-h-[44px] w-full resize-none border-0 bg-transparent px-1 py-1.5 shadow-none",
            "focus-visible:ring-0 focus-visible:ring-offset-0"
          )}
          style={{ maxHeight: `${textareaMaxHeight}px` }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && rewind) {
              e.preventDefault();
              rewind.onCancel();
              setMessage("");
              return;
            }
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
        />

        {/* The toolbar. Wraps rather than squeezing, so a narrow surface loses
            a line instead of losing a control. */}
        <div className="flex items-center gap-1 min-w-0 flex-wrap">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => fileInputRef.current?.click()}
                disabled={isStreaming || disabled}
                className="h-8 w-8 shrink-0 rounded-lg text-muted-foreground"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">Attach files</TooltipContent>
          </Tooltip>
          {tier !== undefined && onTierChange && (
            <TierPicker
              tier={tier}
              onChange={onTierChange}
              disabled={isStreaming || disabled}
            />
          )}
          {onModeToggle && mode !== undefined && (
            <ModeToggle mode={mode} onToggle={onModeToggle} disabled={isStreaming || disabled} />
          )}

        {enableGenerationModes && (
          <div className="flex flex-wrap items-center gap-0.5 min-w-0">
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={pickerDisabled}
                      className={cn(
                        "h-7 gap-0.5 px-1.5 text-muted-foreground",
                        generationMode !== "general" && "text-primary bg-primary/10"
                      )}
                    >
                      <ModeIcon className="h-3.5 w-3.5" />
                      <ChevronDown className="h-3 w-3 opacity-60" />
                    </Button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent side="top">{modeLabel}</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="start" side="top" className="min-w-[9rem]">
                {(Object.keys(GENERATION_MODE_META) as GenerationMode[]).map((m) => {
                  const meta = GENERATION_MODE_META[m];
                  const Icon = meta.icon;
                  return (
                    <DropdownMenuItem
                      key={m}
                      disabled={pickerDisabled}
                      onClick={() => {
                        setGenerationMode(m);
                        setGenerationOptions({});
                      }}
                      className={cn(
                        "gap-2",
                        generationMode === m && "bg-accent"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{meta.label}</span>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>

            {generationMode === "image" && (
              <>
                <OptionPopover
                  tip="Aspect ratio"
                  disabled={pickerDisabled}
                  active={!!generationOptions.aspect_ratio}
                  contentClassName="w-52"
                  content={
                    <>
                      <p className="text-[11px] text-muted-foreground mb-1.5">Aspect ratio</p>
                      <div className="flex flex-wrap gap-1">
                        {IMAGE_ASPECTS.map((a) => (
                          <OptionChip
                            key={a}
                            label={a}
                            active={generationOptions.aspect_ratio === a}
                            disabled={pickerDisabled}
                            onClick={() =>
                              patchOptions({
                                aspect_ratio:
                                  generationOptions.aspect_ratio === a ? undefined : a,
                              })
                            }
                          />
                        ))}
                      </div>
                    </>
                  }
                >
                  <Ratio className="h-3.5 w-3.5" />
                </OptionPopover>

                <OptionPopover
                  tip="Resolution"
                  disabled={pickerDisabled}
                  active={!!generationOptions.image_size}
                  contentClassName="w-40"
                  content={
                    <>
                      <p className="text-[11px] text-muted-foreground mb-1.5">Resolution</p>
                      <div className="flex flex-wrap gap-1">
                        {IMAGE_SIZES.map((s) => (
                          <OptionChip
                            key={s}
                            label={s}
                            active={generationOptions.image_size === s}
                            disabled={pickerDisabled}
                            onClick={() =>
                              patchOptions({
                                image_size:
                                  generationOptions.image_size === s ? undefined : s,
                              })
                            }
                          />
                        ))}
                      </div>
                    </>
                  }
                >
                  <Scan className="h-3.5 w-3.5" />
                </OptionPopover>

                <OptionPopover
                  tip="Style"
                  disabled={pickerDisabled}
                  active={!!generationOptions.style_card_id}
                  contentClassName="w-56 max-h-64 overflow-y-auto"
                  content={
                    <>
                      <p className="text-[11px] text-muted-foreground mb-1.5">Style card</p>
                      <StyleCardPicker
                        cards={styleCards}
                        selectedId={generationOptions.style_card_id}
                        disabled={pickerDisabled}
                        onToggle={(id) =>
                          patchOptions({
                            style_card_id:
                              generationOptions.style_card_id === id ? undefined : id,
                          })
                        }
                      />
                    </>
                  }
                >
                  <Palette className="h-3.5 w-3.5" />
                </OptionPopover>
              </>
            )}

            {generationMode === "video" && (
              <>
                <OptionPopover
                  tip="Aspect ratio"
                  disabled={pickerDisabled}
                  active={!!generationOptions.aspect_ratio}
                  contentClassName="w-40"
                  content={
                    <>
                      <p className="text-[11px] text-muted-foreground mb-1.5">Aspect ratio</p>
                      <div className="flex flex-wrap gap-1">
                        {VIDEO_ASPECTS.map((a) => (
                          <OptionChip
                            key={a}
                            label={a}
                            active={generationOptions.aspect_ratio === a}
                            disabled={pickerDisabled}
                            onClick={() =>
                              patchOptions({
                                aspect_ratio:
                                  generationOptions.aspect_ratio === a ? undefined : a,
                              })
                            }
                          />
                        ))}
                      </div>
                    </>
                  }
                >
                  <Ratio className="h-3.5 w-3.5" />
                </OptionPopover>

                <OptionPopover
                  tip="Resolution"
                  disabled={pickerDisabled}
                  active={!!generationOptions.resolution}
                  contentClassName="w-40"
                  content={
                    <>
                      <p className="text-[11px] text-muted-foreground mb-1.5">Resolution</p>
                      <div className="flex flex-wrap gap-1">
                        {VIDEO_RESOLUTIONS.map((r) => (
                          <OptionChip
                            key={r}
                            label={r}
                            active={generationOptions.resolution === r}
                            disabled={pickerDisabled}
                            onClick={() =>
                              patchOptions({
                                resolution:
                                  generationOptions.resolution === r ? undefined : r,
                              })
                            }
                          />
                        ))}
                      </div>
                    </>
                  }
                >
                  <Scan className="h-3.5 w-3.5" />
                </OptionPopover>

                <OptionPopover
                  tip="Duration"
                  disabled={pickerDisabled}
                  active={!!generationOptions.duration_seconds}
                  contentClassName="w-48"
                  content={
                    <>
                      <p className="text-[11px] text-muted-foreground mb-1.5">Duration</p>
                      <div className="flex flex-wrap gap-1">
                        {VIDEO_DURATIONS.map((d) => (
                          <OptionChip
                            key={d}
                            label={`${d}s`}
                            active={generationOptions.duration_seconds === d}
                            disabled={pickerDisabled}
                            onClick={() =>
                              patchOptions({
                                duration_seconds:
                                  generationOptions.duration_seconds === d
                                    ? undefined
                                    : d,
                              })
                            }
                          />
                        ))}
                      </div>
                    </>
                  }
                >
                  <Timer className="h-3.5 w-3.5" />
                </OptionPopover>

                <OptionPopover
                  tip="Style"
                  disabled={pickerDisabled}
                  active={!!generationOptions.style_card_id}
                  contentClassName="w-56 max-h-64 overflow-y-auto"
                  content={
                    <>
                      <p className="text-[11px] text-muted-foreground mb-1.5">Style card</p>
                      <StyleCardPicker
                        cards={styleCards}
                        selectedId={generationOptions.style_card_id}
                        disabled={pickerDisabled}
                        onToggle={(id) =>
                          patchOptions({
                            style_card_id:
                              generationOptions.style_card_id === id ? undefined : id,
                          })
                        }
                      />
                    </>
                  }
                >
                  <Palette className="h-3.5 w-3.5" />
                </OptionPopover>

                <OptionPopover
                  tip="Characters"
                  disabled={pickerDisabled}
                  active={selectedCharacterIds.length > 0}
                  contentClassName="w-56 max-h-64 overflow-y-auto"
                  content={
                    <>
                      <p className="text-[11px] text-muted-foreground mb-1.5">
                        Keep these subjects identical (max 3)
                      </p>
                      <CharacterPicker
                        characters={characters}
                        selectedIds={selectedCharacterIds}
                        disabled={pickerDisabled}
                        onToggle={(id) => {
                          const next = selectedCharacterIds.includes(id)
                            ? selectedCharacterIds.filter((c) => c !== id)
                            : [...selectedCharacterIds, id].slice(0, 3);
                          patchOptions({
                            character_ids: next.length > 0 ? next : undefined,
                          });
                        }}
                        onCreate={() => setCharacterDialogOpen(true)}
                      />
                    </>
                  }
                >
                  <Users className="h-3.5 w-3.5" />
                </OptionPopover>

                <OptionPopover
                  tip="Start frame"
                  disabled={pickerDisabled}
                  active={!!generationOptions.first_frame_asset_id}
                  contentClassName="w-56 max-h-64 overflow-y-auto"
                  content={
                    <>
                      <p className="text-[11px] text-muted-foreground mb-1.5">
                        Open the video on this image
                      </p>
                      <FramePicker
                        assets={frameOptions}
                        selectedId={generationOptions.first_frame_asset_id}
                        disabled={pickerDisabled}
                        onToggle={(id) => {
                          const clearing =
                            generationOptions.first_frame_asset_id === id;
                          patchOptions({
                            first_frame_asset_id: clearing ? undefined : id,
                            // An end frame needs a start frame, so drop it too.
                            ...(clearing ? { last_frame_asset_id: undefined } : {}),
                          });
                        }}
                      />
                    </>
                  }
                >
                  <SkipBack className="h-3.5 w-3.5" />
                </OptionPopover>

                <OptionPopover
                  tip={
                    generationOptions.first_frame_asset_id
                      ? "End frame"
                      : "End frame — pick a start frame first"
                  }
                  disabled={
                    pickerDisabled || !generationOptions.first_frame_asset_id
                  }
                  active={!!generationOptions.last_frame_asset_id}
                  contentClassName="w-56 max-h-64 overflow-y-auto"
                  content={
                    <>
                      <p className="text-[11px] text-muted-foreground mb-1.5">
                        End the video on this image
                      </p>
                      <FramePicker
                        assets={frameOptions}
                        selectedId={generationOptions.last_frame_asset_id}
                        disabled={pickerDisabled}
                        onToggle={(id) =>
                          patchOptions({
                            last_frame_asset_id:
                              generationOptions.last_frame_asset_id === id
                                ? undefined
                                : id,
                          })
                        }
                      />
                    </>
                  }
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </OptionPopover>

                <IconTipButton
                  tip={generationOptions.audio === false ? "Audio off" : "Audio on"}
                  disabled={pickerDisabled}
                  active={generationOptions.audio === false}
                  onClick={() =>
                    patchOptions({
                      audio: generationOptions.audio === false ? true : false,
                    })
                  }
                >
                  {generationOptions.audio === false ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </IconTipButton>
              </>
            )}
          </div>
        )}

          {/* Pushes send to the far end, so the control you reach for while a
              run is going is always in the same place. */}
          <div className="flex-1 min-w-[8px]" />

          {!canStop && !isStreaming && (
            <span className="hidden shrink-0 pr-0.5 text-[10px] text-muted-foreground sm:inline">
              ⏎
            </span>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                // While a run is going this is the stop control, so it must not
                // submit the form or be disabled by an empty box.
                type={canStop ? "button" : "submit"}
                onClick={canStop ? onStop : undefined}
                aria-label={canStop ? "Stop" : "Send"}
                disabled={
                  canStop
                    ? false
                    : isPrefillActive ||
                      ((!message.trim() && files.length === 0) || isStreaming || disabled)
                }
                size="icon"
                className="h-11 w-11 shrink-0 rounded-lg"
              >
                {canStop ? (
                  <Square className="h-3 w-3 fill-current" />
                ) : isStreaming ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">{canStop ? "Stop" : "Send"}</TooltipContent>
          </Tooltip>
        </div>
      </form>

      {/* What this is about to cost. Only for video, where the figure is a firm
          price rather than an estimate, and where the charge cannot be undone. */}
      {enableGenerationModes && generationMode === "video" && (
        <p className="pt-1 text-[11px] text-muted-foreground">
          About{" "}
          {formatCredits(
            videoCreditsFor({
              resolution: generationOptions.resolution,
              seconds: generationOptions.duration_seconds,
              // Audio is ON unless it has been explicitly switched off — the
              // toggle reads `audio === false`, and the backend defaults to
              // true. Leaving this out quotes the silent rate for a clip that
              // will be charged with sound: 19/s against 25/s, a 32%
              // understatement on the default path.
              withAudio: generationOptions.audio !== false,
            }),
          )}{" "}
          credits
        </p>
      )}

      <ConfirmVideoDialog
        open={confirmVideoOpen}
        onOpenChange={setConfirmVideoOpen}
        onConfirm={() => {
          setConfirmVideoOpen(false);
          dispatch();
        }}
        resolution={generationOptions.resolution}
        seconds={generationOptions.duration_seconds}
        withAudio={generationOptions.audio !== false}
        balance={creditBalance?.credits}
      />

      <CharacterCreateDialog
        open={characterDialogOpen}
        onOpenChange={setCharacterDialogOpen}
        assets={frameOptions}
        isSaving={createCharacter.isPending}
        error={
          createCharacter.error instanceof Error
            ? createCharacter.error.message
            : null
        }
        onConfirm={(payload) =>
          createCharacter.mutate(payload, {
            onSuccess: () => setCharacterDialogOpen(false),
          })
        }
      />
    </div>

    {/* The standing reminder that AI output needs checking, the same line other
        AI products carry. Outside the composer's border, so it reads as a note
        about the conversation rather than part of the field. */}
    <p className="pt-1.5 text-center text-[11px] leading-snug text-muted-foreground">
      AETEA can make mistakes. Check important information.
    </p>
    </div>
  );
});
