import React, { useEffect, useState } from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import {
  ArrowUp,
  Pencil,
  Pin,
  PinOff,
  Search,
  Trash2,
  X,
} from "lucide-react-native";
import { alpha, useColors } from "../../lib/theme";
import { useNotesStore, type Note } from "../../stores/moduleStores";
import {
  Button,
  Empty,
  ErrorRow,
  Field,
  Screen,
  SectionLabel,
  Sheet,
} from "../../components/ui/kit";
import { confirmDelete, showActions } from "../../components/ui/Dialog";

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function NoteCard({ note, onOpen }: { note: Note; onOpen: (n: Note) => void }) {
  const c = useColors();
  const { update, remove } = useNotesStore();
  const more = () =>
    showActions(note.title, [
      { label: "Edit", icon: Pencil, onPress: () => onOpen(note) },
      {
        label: note.isPinned ? "Unpin" : "Pin to top",
        icon: note.isPinned ? PinOff : Pin,
        onPress: () => update(note.id, { isPinned: !note.isPinned }),
      },
      {
        label: "Delete",
        icon: Trash2,
        destructive: true,
        onPress: () => confirmDelete("note", note.title, () => remove(note.id)),
      },
    ]);
  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={() => onOpen(note)}
      onLongPress={more}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={`${note.title}. Tap to edit, long press for more`}
      style={{
        padding: 16,
        gap: 6,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.isDark ? "#0e0e12" : "#fff",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text
          numberOfLines={1}
          style={{ color: c.text, fontSize: 15.5, fontWeight: "700", flex: 1 }}
        >
          {note.title}
        </Text>
        {note.isPinned ? (
          <Pin size={14} color="#f59e0b" fill="#f59e0b" />
        ) : null}
      </View>
      {note.content && note.content !== note.title ? (
        <Text
          numberOfLines={3}
          style={{ color: c.subtle, fontSize: 14, lineHeight: 20 }}
        >
          {note.content}
        </Text>
      ) : null}
      <Text style={{ color: alpha(c.subtle, 0.8), fontSize: 12 }}>
        {fmt(note.updatedAt)}
        {note.tags.length
          ? ` · ${note.tags.map((t) => `#${t.replace(/^#/, "")}`).join(" ")}`
          : ""}
      </Text>
    </TouchableOpacity>
  );
}

function EditNote({ note, onClose }: { note: Note; onClose: () => void }) {
  const { update } = useNotesStore();
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  return (
    <>
      <Field
        label="Title"
        value={title}
        onChangeText={setTitle}
        maxLength={255}
      />
      <Field
        label="Note"
        value={content}
        onChangeText={setContent}
        multiline
        style={{ minHeight: 220, textAlignVertical: "top" }}
      />
      <Button
        title="Save"
        disabled={!title.trim() || !content.trim()}
        onPress={() => {
          update(note.id, { title: title.trim(), content: content.trim() });
          onClose();
        }}
      />
    </>
  );
}

export default function NotesScreen() {
  const c = useColors();
  const { items, load, loading, error, add } = useNotesStore();
  const [quick, setQuick] = useState("");
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Note | null>(null);

  useEffect(() => {
    load();
  }, [load]);

  const q = query.trim().toLowerCase();
  const list = items.filter(
    (n) =>
      !q ||
      n.title.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q),
  );
  const pinned = list.filter((n) => n.isPinned);
  const others = list.filter((n) => !n.isPinned);

  const quickAdd = () => {
    const text = quick.trim();
    if (!text) return;
    const [first, ...rest] = text.split("\n");
    add({
      title: first.slice(0, 80),
      content: rest.join("\n").trim() || text,
      color: "#0052FF",
      isPinned: false,
      tags: [],
    });
    setQuick("");
  };

  return (
    <Screen
      title="Notes"
      onRefresh={load}
      refreshing={loading && items.length > 0}
    >
      {/* One bar: write a note, or tap search */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          minHeight: 48,
          paddingLeft: 14,
          paddingRight: 6,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.card,
        }}
      >
        {searching ? <Search size={16} color={c.subtle} /> : null}
        <TextInput
          value={searching ? query : quick}
          onChangeText={searching ? setQuery : setQuick}
          onSubmitEditing={searching ? undefined : quickAdd}
          returnKeyType={searching ? "search" : "done"}
          placeholder={searching ? "Search notes" : "Jot something down…"}
          placeholderTextColor={alpha(c.subtle, 0.7)}
          style={{ flex: 1, color: c.text, fontSize: 15, paddingVertical: 12 }}
          accessibilityLabel={searching ? "Search notes" : "New note"}
        />
        {!searching && quick.trim() ? (
          <TouchableOpacity
            onPress={quickAdd}
            accessibilityLabel="Add note"
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              backgroundColor: c.primary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ArrowUp size={18} color="#fff" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => {
              setSearching(!searching);
              setQuery("");
            }}
            accessibilityLabel={searching ? "Close search" : "Search notes"}
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {searching ? (
              <X size={18} color={c.subtle} />
            ) : (
              <Search size={18} color={c.subtle} />
            )}
          </TouchableOpacity>
        )}
      </View>

      {error ? <ErrorRow text={error} onRetry={load} /> : null}
      {items.length === 0 && !loading ? (
        <Empty
          emoji="📝"
          title="No notes yet"
          text="Write down an idea before it slips away."
        />
      ) : null}
      {q && list.length === 0 ? (
        <Text style={{ color: c.subtle, textAlign: "center" }}>
          No notes match “{query}”.
        </Text>
      ) : null}

      {pinned.length ? <SectionLabel>Pinned</SectionLabel> : null}
      {pinned.map((n) => (
        <NoteCard key={n.id} note={n} onOpen={setOpen} />
      ))}
      {pinned.length && others.length ? (
        <SectionLabel>Others</SectionLabel>
      ) : null}
      {others.map((n) => (
        <NoteCard key={n.id} note={n} onOpen={setOpen} />
      ))}

      <Sheet visible={!!open} onClose={() => setOpen(null)} title="Edit note">
        {open ? (
          <EditNote key={open.id} note={open} onClose={() => setOpen(null)} />
        ) : null}
      </Sheet>
    </Screen>
  );
}
