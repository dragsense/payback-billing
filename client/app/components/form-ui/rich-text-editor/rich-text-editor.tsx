import { useEffect, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Code2,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from "lucide-react";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { toRichHtml } from "./rich-text";

export type RichTextEditorProps = {
  value: string | null | undefined;
  /** Emits HTML, or `""` when the editor is empty. */
  onChange: (html: string) => void;
  onBlur?: () => void;
  /** Uploads a picked / pasted / dropped image and resolves to its public url. */
  onUploadImage?: (file: File) => Promise<string>;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  id?: string;
  className?: string;
};

/**
 * Tiptap rich-text field. Controlled via `value` / `onChange` (HTML), so it
 * drops straight into a SchemaForm `render`. Images go through
 * `onUploadImage` — only the returned url is stored, never base64.
 */
export function RichTextEditor({
  value,
  onChange,
  onBlur,
  onUploadImage,
  placeholder,
  disabled = false,
  invalid = false,
  id,
  className,
}: RichTextEditorProps) {
  const { t } = useI18n();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Handlers read the latest props through a ref — the editor is created once.
  const uploadRef = useRef(onUploadImage);
  uploadRef.current = onUploadImage;
  const editorRef = useRef<Editor | null>(null);

  const insertImages = async (editor: Editor, files: File[], pos?: number) => {
    const upload = uploadRef.current;
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!upload || images.length === 0) return false;

    setUploadError(null);
    for (const file of images) {
      setUploading((n) => n + 1);
      try {
        const src = await upload(file);
        const image = { type: "image", attrs: { src, alt: file.name } };
        const chain = editor.chain().focus();
        if (pos != null) chain.insertContentAt(pos, image).run();
        else chain.insertContent(image).run();
      } catch {
        setUploadError(t("common.editor.uploadFailed"));
      } finally {
        setUploading((n) => n - 1);
      }
    }
    return true;
  };

  const editor = useEditor({
    // SSR: render only once mounted in the browser.
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      Image.configure({ inline: false }),
      Placeholder.configure({ placeholder: placeholder ?? "" }),
    ],
    content: toRichHtml(value),
    editorProps: {
      attributes: {
        ...(id && { id }),
        class: "rich-content min-h-40 px-3 py-2 text-sm focus:outline-none",
      },
      handlePaste: (view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []);
        if (!files.some((f) => f.type.startsWith("image/")) || !editorRef.current) return false;
        void insertImages(editorRef.current, files);
        return true;
      },
      handleDrop: (view, event) => {
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (!files.some((f) => f.type.startsWith("image/")) || !editorRef.current) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        void insertImages(editorRef.current, files, pos);
        return true;
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
    onBlur: () => onBlur?.(),
  });

  editorRef.current = editor;

  // Keep in sync when the form resets / loads a different record.
  useEffect(() => {
    if (!editor) return;
    const next = toRichHtml(value);
    const current = editor.isEmpty ? "" : editor.getHTML();
    if (next !== current) editor.commands.setContent(next, { emitUpdate: false });
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);

  return (
    <div
      className={cn(
        "rounded-md border border-input bg-transparent shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
        invalid && "border-destructive ring-destructive/20",
        disabled && "opacity-60",
        className,
      )}
    >
      {editor ? (
        <Toolbar
          editor={editor}
          disabled={disabled}
          canUpload={Boolean(onUploadImage)}
          onPickImage={() => fileInput.current?.click()}
        />
      ) : (
        <div className="h-10 border-b border-input" />
      )}

      <EditorContent editor={editor} />

      {uploading > 0 || uploadError ? (
        <div className="flex items-center gap-2 border-t border-input px-3 py-1.5 text-xs">
          {uploading > 0 ? (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              {t("common.editor.uploading")}
            </span>
          ) : (
            <span className="text-destructive">{uploadError}</span>
          )}
        </div>
      ) : null}

      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (editor) void insertImages(editor, files);
        }}
      />
    </div>
  );
}

function Toolbar({
  editor,
  disabled,
  canUpload,
  onPickImage,
}: {
  editor: Editor;
  disabled: boolean;
  canUpload: boolean;
  onPickImage: () => void;
}) {
  const { t } = useI18n();
  // Re-render only when the active marks change, not on every keystroke.
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      heading: e.isActive("heading", { level: 2 }),
      bulletList: e.isActive("bulletList"),
      orderedList: e.isActive("orderedList"),
      blockquote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"),
      link: e.isActive("link"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  const setLink = () => {
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt(t("common.editor.linkPrompt"), previous ?? "https://");
    if (url === null) return;
    if (url.trim() === "") chain().extendMarkRange("link").unsetLink().run();
    else chain().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-input p-1">
      <ToolButton label={t("common.editor.bold")} active={state.bold} disabled={disabled} onClick={() => chain().toggleBold().run()}>
        <Bold />
      </ToolButton>
      <ToolButton label={t("common.editor.italic")} active={state.italic} disabled={disabled} onClick={() => chain().toggleItalic().run()}>
        <Italic />
      </ToolButton>
      <ToolButton label={t("common.editor.underline")} active={state.underline} disabled={disabled} onClick={() => chain().toggleUnderline().run()}>
        <Underline />
      </ToolButton>
      <ToolButton label={t("common.editor.strike")} active={state.strike} disabled={disabled} onClick={() => chain().toggleStrike().run()}>
        <Strikethrough />
      </ToolButton>
      <Divider />
      <ToolButton label={t("common.editor.heading")} active={state.heading} disabled={disabled} onClick={() => chain().toggleHeading({ level: 2 }).run()}>
        <Heading2 />
      </ToolButton>
      <ToolButton label={t("common.editor.bulletList")} active={state.bulletList} disabled={disabled} onClick={() => chain().toggleBulletList().run()}>
        <List />
      </ToolButton>
      <ToolButton label={t("common.editor.orderedList")} active={state.orderedList} disabled={disabled} onClick={() => chain().toggleOrderedList().run()}>
        <ListOrdered />
      </ToolButton>
      <ToolButton label={t("common.editor.blockquote")} active={state.blockquote} disabled={disabled} onClick={() => chain().toggleBlockquote().run()}>
        <Quote />
      </ToolButton>
      <ToolButton label={t("common.editor.codeBlock")} active={state.codeBlock} disabled={disabled} onClick={() => chain().toggleCodeBlock().run()}>
        <Code2 />
      </ToolButton>
      <Divider />
      <ToolButton label={t("common.editor.link")} active={state.link} disabled={disabled} onClick={setLink}>
        <Link2 />
      </ToolButton>
      {canUpload ? (
        <ToolButton label={t("common.editor.image")} disabled={disabled} onClick={onPickImage}>
          <ImagePlus />
        </ToolButton>
      ) : null}
      <Divider />
      <ToolButton label={t("common.editor.undo")} disabled={disabled || !state.canUndo} onClick={() => chain().undo().run()}>
        <Undo2 />
      </ToolButton>
      <ToolButton label={t("common.editor.redo")} disabled={disabled || !state.canRedo} onClick={() => chain().redo().run()}>
        <Redo2 />
      </ToolButton>
    </div>
  );
}

function ToolButton({
  label,
  active = false,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4",
        active && "bg-accent text-accent-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-0.5 h-5 w-px bg-border" aria-hidden />;
}
