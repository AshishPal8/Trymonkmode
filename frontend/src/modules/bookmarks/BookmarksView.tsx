"use client";

import React, { useState } from "react";
import { useApp } from "@/lib/store";
import {
  Plus,
  ExternalLink,
  Star,
  CheckCircle2,
  Trash2,
  Code2,
  Video,
  BookOpen,
  FileText,
  Globe,
  Bookmark,
  Search,
  Sparkles,
} from "lucide-react";
import { formatDatePretty } from "@/lib/utils";
import { BookmarkItem } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ModuleContainer } from "@/components/layout/ModuleContainer";
import { MoreMenu } from "@/components/layout/MoreMenu";
import { PageToolbar, ToolbarButton, TOOLBAR_CONTROL } from "@/components/layout/PageToolbar";
import { OrganizeResourcesModal, ResourceAiNotesBlock } from "./ResourceAi";
import { CustomSelect } from "@/components/ui/select";
import { categoryFromUrl, hostOf, previewImage } from "./linkPreview";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

export function BookmarksView() {
  const {
    bookmarks,
    addBookmark,
    toggleBookmarkFavorite,
    toggleBookmarkRead,
    deleteBookmark,
  } = useApp();

  const [showOrganize, setShowOrganize] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);

  // New Bookmark State
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");

  // Filter by the categories the user actually has.
  const categories = ["all", ...new Set(bookmarks.map((b) => b.category))];

  const filteredBookmarks = bookmarks.filter((bm) => {
    if (activeCategory !== "all" && bm.category !== activeCategory)
      return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        bm.title.toLowerCase().includes(q) ||
        bm.url.toLowerCase().includes(q) ||
        bm.notes?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCreateBookmark = (e: React.FormEvent) => {
    e.preventDefault();
    const link = url.trim();
    if (!link) return;
    const category = categoryFromUrl(link);

    // Title is optional: left empty, the server fills in the page's own title.
    addBookmark({
      title: title.trim(),
      url: link,
      category,
      type: category === "YouTube" ? "video" : category === "GitHub" ? "repo" : "link",
      tags: [],
      notes: notes.trim() || undefined,
      isFavorite: false,
      isRead: false,
    });

    setTitle("");
    setUrl("");
    setNotes("");
    setShowAddModal(false);
  };

  const getCategoryIcon = (cat: BookmarkItem["category"]) => {
    switch (cat) {
      case "GitHub":
        return <Code2 className="w-4 h-4 text-primary" />;
      case "YouTube":
        return <Video className="w-4 h-4 text-rose-500" />;
      case "Books":
        return <BookOpen className="w-4 h-4 text-amber-500" />;
      case "Articles":
        return <FileText className="w-4 h-4 text-sky-500" />;
      default:
        return <Globe className="w-4 h-4 text-emerald-500" />;
    }
  };

  return (
    <ModuleContainer>
      <PageToolbar
        title="Resources"
        subtitle="Links, videos and books worth keeping."
        left={
          <>
            <CustomSelect
              className={`${TOOLBAR_CONTROL} w-28 sm:w-36 shrink-0`}
              value={activeCategory}
              onChange={setActiveCategory}
              options={categories.map((cat) => ({ value: cat, label: cat === "all" ? "All" : cat }))}
            />
            <Input
              leftIcon={<Search className="w-3.5 h-3.5" />}
              placeholder="Search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClear={() => setSearchQuery("")}
              containerClassName="flex-1 min-w-0 sm:max-w-64"
              className={`${TOOLBAR_CONTROL} py-0`}
            />
          </>
        }
      >
        <MoreMenu items={[{ label: "Ask AI · Organise", icon: <Sparkles className="w-4 h-4 text-primary" />, onSelect: () => setShowOrganize(true) }]} />
        <ToolbarButton icon={<Plus className="w-3.5 h-3.5" />} label="Save resource" onClick={() => setShowAddModal(true)} />
      </PageToolbar>
      <OrganizeResourcesModal isOpen={showOrganize} onClose={() => setShowOrganize(false)} bookmarks={bookmarks} />

      {/* Bookmarks Grid */}
      {filteredBookmarks.length === 0 ? (
        <div className="p-12 text-center rounded-3xl ios-card border border-border space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-muted/60 text-muted-foreground flex items-center justify-center mx-auto shadow-sm">
            <Bookmark className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">
              No Saved Resources Yet
            </h3>
            <p className="text-xs text-muted-foreground max-w-xs mx-auto">
              Save key GitHub repositories, documentation links, and tools to
              build your developer vault.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-xl px-4 py-2 shadow-sm cursor-pointer inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Resource</span>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
          {filteredBookmarks.map((bm) => (
            <div
              key={bm.id}
              className="ios-card rounded-3xl p-5 space-y-3 relative flex flex-col justify-between overflow-hidden"
            >
              <div className="space-y-2.5">
                <PreviewImage bm={bm} />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-muted">
                      {getCategoryIcon(bm.category)}
                    </div>
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      {bm.category}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => toggleBookmarkFavorite(bm.id)}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        bm.isFavorite
                          ? "text-amber-500 fill-amber-500"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Star className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => deleteBookmark(bm.id)}
                      className="p-1.5 text-muted-foreground hover:text-rose-500 rounded-lg transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <a
                    href={bm.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm sm:text-base font-bold text-card-foreground hover:text-primary transition flex items-center gap-1.5 group"
                  >
                    <span className="truncate">{bm.title || hostOf(bm.url)}</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition shrink-0" />
                  </a>

                  {bm.notes && (
                    <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                      {bm.notes}
                    </p>
                  )}
                </div>

                <ResourceAiNotesBlock bookmark={bm} />

              </div>

              {/* Card Footer */}
              <div className="flex items-center justify-between pt-3 border-t border-border text-[11px] text-muted-foreground">
                <span>Added {formatDatePretty(bm.createdAt)}</span>

                <button
                  onClick={() => toggleBookmarkRead(bm.id)}
                  className={`flex items-center gap-1 text-xs font-semibold transition cursor-pointer ${
                    bm.isRead
                      ? "text-emerald-500"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{bm.isRead ? "Reviewed" : "To Read"}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Bookmark Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Save a link"
        icon={<Bookmark className="w-4 h-4" />}
        topAccentColor="var(--primary)"
        maxWidth="md"
      >
        <form onSubmit={handleCreateBookmark} className="space-y-3.5 pt-1">
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Link</label>
            <Input
              type="url"
              required
              autoFocus
              placeholder="Paste a link: YouTube, article, GitHub…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Title (optional)</label>
            <Input type="text" maxLength={255} placeholder="We'll use the page's title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              placeholder="Why save it?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-muted/50 border border-border text-xs focus:outline-none focus:ring-2 focus:ring-primary text-foreground transition resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border/60">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground rounded-xl transition cursor-pointer"
            >
              Cancel
            </button>
            <Button
              type="submit"
              className="bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-xl px-5 py-2 shadow-sm cursor-pointer"
            >
              Save
            </Button>
          </div>
        </form>
      </Modal>
    </ModuleContainer>
  );
}

/** The link's preview picture, if it has one. Hidden if the picture fails to load. */
function PreviewImage({ bm }: { bm: BookmarkItem }) {
  const src = previewImage(bm);
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return (
    <a href={bm.url} target="_blank" rel="noreferrer" className="block -mx-5 -mt-5 mb-1 aspect-video bg-muted overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element -- pictures come from any site */}
      <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="w-full h-full object-cover" />
    </a>
  );
}
