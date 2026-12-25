import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Award,
  Calculator,
  GraduationCap,
  Plus,
  Target,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { PrimaryAction } from "@/components/layout/PrimaryAction";
import { Card, Chip, SectionHeader } from "@/components/ui/primitives";
import { BottomSheet, ConfirmDialog } from "@/components/edit/Sheet";
import { TextField } from "@/components/edit/Fields";
import { ActionButton } from "@/components/edit/Buttons";
import { useAppStore, useHydrated } from "@/store/useAppStore";
import { GRADE_KEYS } from "@/lib/schema";
import { cumulativeGpa, semesterGpa, gradeBreakdown, requiredNextGpa } from "@/lib/cgpa";
import { haptics } from "@/lib/haptics";
import { sound } from "@/lib/sound";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/cgpa")({
  head: () => ({
    meta: [
      { title: "CGPA — SkillSync" },
      { name: "description", content: "Semester-wise SGPA and cumulative CGPA tracker." },
      { property: "og:title", content: "CGPA — SkillSync" },
      { property: "og:description", content: "Grades, decoded." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CgpaPage,
});

function CgpaPage() {
  const hydrated = useHydrated();
  const enabled = useAppStore((s) => s.preferences.modules.cgpa);
  const semesters = useAppStore((s) => s.cgpa.semesters);
  const addCgpaSemester = useAppStore((s) => s.addCgpaSemester);
  const deleteCgpaSemester = useAppStore((s) => s.deleteCgpaSemester);
  const addCgpaSubject = useAppStore((s) => s.addCgpaSubject);
  const updateCgpaSubject = useAppStore((s) => s.updateCgpaSubject);
  const deleteCgpaSubject = useAppStore((s) => s.deleteCgpaSubject);

  const [openSubject, setOpenSubject] = useState<string | null>(null);
  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [subjectCredits, setSubjectCredits] = useState("3");
  const [confirmDeleteSem, setConfirmDeleteSem] = useState<string | null>(null);
  const [target, setTarget] = useState("9");

  const { cgpa, credits } = useMemo(() => cumulativeGpa(semesters), [semesters]);
  const breakdown = useMemo(() => gradeBreakdown(semesters), [semesters]);
  const sorted = useMemo(() => [...semesters].sort((a, b) => a.number - b.number), [semesters]);

  const targetNum = parseFloat(target) || 0;
  const required = useMemo(() => {
    if (cgpa === null || targetNum <= cgpa) return null;
    const nextCredits = Math.max(20, Math.round(credits / Math.max(1, semesters.length)));
    return requiredNextGpa(cgpa, credits, targetNum, nextCredits);
  }, [cgpa, credits, targetNum, semesters.length]);

  const addSubject = () => {
    const name = subjectName.trim();
    if (!name || !openSubject) return;
    const creditsNum = Math.min(10, Math.max(1, parseInt(subjectCredits, 10) || 3));
    addCgpaSubject(openSubject, { name, code: subjectCode.trim(), credits: creditsNum });
    haptics.success();
    sound.success();
    setSubjectName("");
    setSubjectCode("");
    setSubjectCredits("3");
    setOpenSubject(null);
  };

  const addSemester = () => {
    const used = new Set(semesters.map((s) => s.number));
    const next = Array.from({ length: 8 }, (_, i) => i + 1).find((n) => !used.has(n)) ?? 1;
    addCgpaSemester(next);
    haptics.success();
    sound.success();
    toast.success(`Semester ${next} added`);
  };

  if (hydrated && !enabled) return <Navigate to="/profile/modules" />;

  return (
    <AppShell>
      <PageHeader
        eyebrow={
          <Link to="/profile" className="page-back-link" aria-label="Back to profile">
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="truncate">Profile</span>
          </Link>
        }
        title="CGPA Tracker"
        subtitle="Semester-wise SGPA on the standard 10-point scale."
        right={<PrimaryAction label="Add Semester" onClick={addSemester} />}
      />

      <div className="space-y-6 px-3 lg:px-0 lg:auto-grid-wide lg:items-start lg:space-y-0">
        <section className="space-y-3">
          {/* Hero CGPA */}
          <Card className="relative overflow-hidden p-6">
            <div className="pointer-events-none absolute inset-0 gradient-mesh opacity-60" />
            <div className="relative flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 text-[12px] font-medium text-muted-foreground">
                  <GraduationCap className="h-3.5 w-3.5" strokeWidth={2} />
                  Cumulative GPA
                </div>
                <div className="mt-2 text-[46px] font-extrabold leading-none tracking-[-0.04em]">
                  {hydrated && cgpa !== null ? cgpa.toFixed(2) : "—"}
                </div>
                <div className="mt-2 text-[13px] text-muted-foreground">
                  {credits} graded credits · {breakdown.subjects} subjects
                </div>
              </div>
              <span className="glass flex h-14 w-14 items-center justify-center rounded-2xl">
                <Award className="h-6 w-6 text-[var(--warning)]" strokeWidth={1.75} />
              </span>
            </div>
            {cgpa !== null ? (
              <div className="relative mt-5 grid grid-cols-4 gap-2">
                {GRADE_KEYS.map((g) => (
                  <div
                    key={g}
                    className="rounded-2xl border border-transparent bg-surface-2 px-2 py-1.5 text-center"
                  >
                    <div className="text-[13px] font-semibold">{breakdown.counts[g] ?? 0}</div>
                    <div className="text-[12px] text-muted-foreground">{g}</div>
                  </div>
                ))}
              </div>
            ) : null}
          </Card>

          {/* Target simulator */}
          <Card className="space-y-3 p-5">
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <Target className="h-4 w-4 text-[var(--primary)]" strokeWidth={1.75} />
              Target simulator
            </div>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Pick a target CGPA — SkillSync computes the SGPA your remaining semesters need.
            </p>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="w-24 rounded-2xl border border-transparent bg-surface-2 px-3 py-2 text-center text-[15px] font-semibold focus:border-[var(--primary)]/40 focus:outline-none"
              />
              <span className="text-[13px] text-muted-foreground">target CGPA</span>
            </div>
            {hydrated && cgpa !== null && targetNum > cgpa ? (
              required !== null ? (
                <div className="rounded-2xl border border-success/20 bg-success/10 px-3 py-2.5 text-[13px] text-success">
                  <TrendingUp className="mr-1 inline h-3.5 w-3.5" strokeWidth={2} />
                  You need an average of <strong>{required.toFixed(2)}</strong> in your remaining
                  semesters to reach {targetNum.toFixed(1)}.
                </div>
              ) : (
                <div className="rounded-2xl border border-warning/20 bg-warning/10 px-3 py-2.5 text-[13px] text-warning">
                  That target is mathematically out of reach — aim slightly lower and keep grinding.
                </div>
              )
            ) : null}
          </Card>
        </section>

        {/* Semesters */}
        <section className="space-y-3">
          <SectionHeader title="Semesters" />
          {sorted.length === 0 ? (
            <Card className="p-8 text-center">
              <Calculator className="mx-auto h-8 w-8 text-muted-foreground/50" strokeWidth={1.5} />
              <div className="mt-3 text-[14px] font-medium">No semesters yet</div>
              <p className="mx-auto mt-1 max-w-[240px] text-[13px] text-muted-foreground">
                Add a semester, drop in subjects with credits and grades, and watch your CGPA
                compute itself.
              </p>
            </Card>
          ) : (
            sorted.map((sem) => {
              const { gpa, credits: semCredits } = semesterGpa(sem);
              return (
                <Card key={sem.id} className="space-y-3 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-foreground/[0.05] text-[13px] font-semibold">
                        {sem.number}
                      </span>
                      <div>
                        <div className="text-[13.5px] font-semibold">Semester {sem.number}</div>
                        <div className="text-[12px] text-muted-foreground">
                          {sem.subjects.length} subjects · {semCredits} credits
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {gpa !== null ? <Chip tone="primary">SGPA {gpa.toFixed(2)}</Chip> : null}
                      <button
                        onClick={() => setConfirmDeleteSem(sem.id)}
                        aria-label={`Delete semester ${sem.number}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>

                  {sem.subjects.length > 0 ? (
                    <div className="space-y-1.5">
                      {sem.subjects.map((sub) => (
                        <div
                          key={sub.id}
                          className="flex flex-wrap items-center gap-2 rounded-2xl bg-surface-2 px-3 py-2.5"
                        >
                          <div className="min-w-0 flex-1 basis-full sm:basis-0">
                            <div className="truncate text-[14px] font-semibold">{sub.name}</div>
                            <div className="text-[12px] text-muted-foreground">
                              {sub.code ? `${sub.code} · ` : ""}
                              {sub.credits} credits
                            </div>
                          </div>
                          <div className="flex w-full items-center gap-1 sm:w-auto">
                            {GRADE_KEYS.map((g) => (
                              <button
                                key={g}
                                onClick={() => {
                                  updateCgpaSubject(sem.id, sub.id, { grade: g });
                                  haptics.selection();
                                }}
                                className={cn(
                                  "flex h-9 min-w-0 flex-1 items-center justify-center rounded-lg text-[13px] font-semibold sm:w-9 transition-colors",
                                  sub.grade === g
                                    ? "gradient-primary text-white"
                                    : "text-muted-foreground hover:bg-foreground/[0.05]",
                                )}
                              >
                                {g}
                              </button>
                            ))}
                            <button
                              onClick={() => deleteCgpaSubject(sem.id, sub.id)}
                              aria-label={`Remove ${sub.name}`}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-danger/10 hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <button
                    onClick={() => setOpenSubject(sem.id)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border py-2.5 text-[13px] font-medium text-muted-foreground transition-colors hover:border-border hover:text-foreground"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} /> Add subject
                  </button>
                </Card>
              );
            })
          )}
        </section>
      </div>

      {/* Add subject sheet */}
      <BottomSheet
        open={openSubject !== null}
        onClose={() => setOpenSubject(null)}
        title="Add subject"
      >
        <div className="space-y-3">
          <TextField
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            placeholder="Subject name, e.g. Database Systems"
            autoFocus
          />
          <div className="grid grid-cols-2 gap-3">
            <TextField
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              placeholder="Code, e.g. CS-301"
            />
            <TextField
              type="number"
              min={1}
              max={10}
              value={subjectCredits}
              onChange={(e) => setSubjectCredits(e.target.value)}
              placeholder="Credits (default 3)"
            />
          </div>
          <ActionButton onClick={addSubject} disabled={!subjectName.trim()}>
            <Plus className="h-4 w-4" strokeWidth={2.25} /> Add subject
          </ActionButton>
        </div>
      </BottomSheet>

      <ConfirmDialog
        open={confirmDeleteSem !== null}
        title="Delete semester?"
        description="This removes the semester and all of its subjects. Your CGPA will be recomputed without it."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (confirmDeleteSem) deleteCgpaSemester(confirmDeleteSem);
          setConfirmDeleteSem(null);
        }}
        onClose={() => setConfirmDeleteSem(null)}
      />
    </AppShell>
  );
}
