"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  GraduationCap,
  Search,
} from "lucide-react";
import { OndarLogo } from "@/components/OndarLogo";
import { ACADEMY_LESSONS, type AcademyTrack } from "@/lib/academyLessons";

const TRACKS: Array<"All" | AcademyTrack> = [
  "All",
  "Launch & First Sale",
  "Operations & Fulfillment",
  "Growth & Repeat Sales",
];

const STORAGE_KEY = "ondar_academy_completed_v1";

export function AcademyClient() {
  const [search, setSearch] = useState("");
  const [selectedTrack, setSelectedTrack] = useState<"All" | AcademyTrack>("All");
  const [openId, setOpenId] = useState<string | null>(ACADEMY_LESSONS[0]?.id || null);
  const [completedIds, setCompletedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCompletedIds(parsed);
        }
      }
    } catch {
      // Ignore
    }
  }, []);

  const toggleCompleted = (id: string) => {
    setCompletedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ACADEMY_LESSONS.filter((lesson) => {
      if (selectedTrack !== "All" && lesson.track !== selectedTrack) return false;
      if (!q) return true;
      return (
        lesson.title.toLowerCase().includes(q) ||
        lesson.summary.toLowerCase().includes(q) ||
        lesson.track.toLowerCase().includes(q) ||
        lesson.keyTakeaways.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [search, selectedTrack]);

  const progressPct = Math.round((completedIds.length / ACADEMY_LESSONS.length) * 100);

  return (
    <main className="min-h-screen bg-[#FDFDFD] text-neutral-900 px-4 py-6 pb-16 antialiased">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex items-center justify-between pb-4 border-b border-neutral-100">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-9 h-9 rounded-full bg-white border border-neutral-200 flex items-center justify-center text-neutral-700 hover:bg-neutral-50"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <OndarLogo />
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/help"
              className="px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
            >
              Help Center
            </Link>
            <Link
              href="/register"
              className="px-3 py-1.5 rounded-xl bg-[#00A859] hover:bg-[#00964E] text-xs font-bold text-white"
            >
              Create shop
            </Link>
          </div>
        </header>

        {/* Hero */}
        <section className="space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F8EF] text-[#007A41] text-[11px] font-bold">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Ondar Academy · Free Playbooks</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-neutral-900 leading-tight">
            Learn how to sell more online in Nigeria<span className="text-[#00A859]">.</span>
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 max-w-xl leading-relaxed">
            Short, 2-minute lessons built for Instagram, WhatsApp, and TikTok vendors — with direct links to launch each tactic in your Ondar shop.
          </p>
        </section>

        {/* Progress Card */}
        <section className="rounded-2xl bg-neutral-900 text-white p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#00A859]" />
              Your Learning Progress
            </span>
            <span className="font-mono font-bold text-emerald-400">
              {completedIds.length} / {ACADEMY_LESSONS.length} completed ({progressPct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-neutral-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#00A859] transition-all duration-300"
              style={{ width: `${Math.max(progressPct, 2)}%` }}
            />
          </div>
        </section>

        {/* Search + Track Filter */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lessons (e.g. photos, flash sale, delivery, WhatsApp)..."
              className="w-full h-12 pl-10 pr-4 rounded-2xl border border-neutral-200 bg-white text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#00A859] shadow-2xs"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {TRACKS.map((track) => (
              <button
                key={track}
                type="button"
                onClick={() => setSelectedTrack(track)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                  selectedTrack === track
                    ? "bg-neutral-900 text-white border-neutral-900"
                    : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300"
                }`}
              >
                {track === "All" ? "All Tracks" : track}
              </button>
            ))}
          </div>
        </div>

        {/* Lessons List */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center space-y-2">
            <p className="text-sm font-bold text-neutral-900">No matching lessons</p>
            <p className="text-xs text-neutral-500">Try clearing your search or switching tracks.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((lesson) => {
              const isOpen = openId === lesson.id;
              const isDone = completedIds.includes(lesson.id);

              return (
                <article
                  key={lesson.id}
                  className={`bg-white border rounded-2xl overflow-hidden shadow-2xs transition-colors ${
                    isDone ? "border-[#A7F3D0]" : "border-neutral-200/90"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : lesson.id)}
                    className="w-full text-left p-4 flex items-start justify-between gap-3 hover:bg-neutral-50/70 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#00A859]">
                          {lesson.track}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-neutral-400">
                          <Clock className="w-3 h-3" />
                          {lesson.readTime}
                        </span>
                        {isDone && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F8EF] text-[#007A41] text-[10px] font-bold">
                            <Check className="w-3 h-3" />
                            Done
                          </span>
                        )}
                      </div>
                      <h2 className="text-sm sm:text-base font-bold text-neutral-900">
                        {lesson.title}
                      </h2>
                      <p className="text-xs text-neutral-500 leading-relaxed">{lesson.summary}</p>
                    </div>

                    <ChevronDown
                      className={`w-4 h-4 text-neutral-400 shrink-0 mt-1 transition-transform ${
                        isOpen ? "rotate-180 text-neutral-800" : ""
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-3 border-t border-neutral-100 bg-neutral-50/50 space-y-4">
                      <div className="space-y-2">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                          Key Takeaways
                        </p>
                        <ul className="space-y-1.5">
                          {lesson.keyTakeaways.map((point, i) => (
                            <li
                              key={i}
                              className="flex items-start gap-2 text-xs text-neutral-700 leading-relaxed"
                            >
                              <CheckCircle2 className="w-4 h-4 text-[#00A859] shrink-0 mt-0.5" />
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-2 p-3 rounded-xl bg-white border border-neutral-200/80">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                          Action Checklist
                        </p>
                        <ol className="space-y-1.5">
                          {lesson.actionChecklist.map((step, i) => (
                            <li
                              key={i}
                              className="flex items-start gap-2 text-xs text-neutral-700 leading-relaxed"
                            >
                              <span className="w-4 h-4 rounded-full bg-neutral-900 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                {i + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => toggleCompleted(lesson.id)}
                          className={`h-10 px-3.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                            isDone
                              ? "bg-[#E8F8EF] border-[#A7F3D0] text-[#007A41]"
                              : "bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isDone ? "Completed" : "Mark as completed"}</span>
                        </button>

                        <Link
                          href={lesson.cta.href}
                          className="h-10 px-4 rounded-xl bg-[#00A859] hover:bg-[#00964E] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span>{lesson.cta.label}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
