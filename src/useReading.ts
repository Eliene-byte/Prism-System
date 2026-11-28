import { useCallback, useEffect, useState } from 'react';
import { lessons, stages } from './content';
import { lessonHref, type StageFilter } from './navigation';

export type RecordOfReading = { page: number; done: boolean };
export type StudyNote = {
  id: string;
  title: string;
  body: string;
  lessonId: string;
  updated: number;
};
type Shelf = {
  saved: string[];
  progress: Record<string, RecordOfReading>;
  lastLesson: string;
  notes: StudyNote[];
  profile: { name: string; stage: StageFilter };
};
// Preserve all bookmarks and reading records created by the original library.
const baseKey = 'sistema-prisma:leituras:v1';
const ids = new Set(lessons.map((lesson) => lesson.id));
function load(storageKey: string, defaultName: string): Shelf {
  const shelf: Shelf = {
    saved: [],
    progress: {},
    lastLesson: '',
    notes: [],
    profile: { name: defaultName, stage: 'all' },
  };
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (!raw || typeof raw !== 'object') return shelf;
    if (Array.isArray(raw.saved))
      shelf.saved = [
        ...new Set<string>(
          raw.saved.filter((id: unknown) => typeof id === 'string' && ids.has(id)),
        ),
      ];
    for (const id of ids) {
      const item = raw.progress?.[id];
      if (item && Number.isInteger(item.page) && item.page >= 0 && item.page < 3)
        shelf.progress[id] = { page: item.page, done: item.done === true };
    }
    if (ids.has(raw.lastLesson)) shelf.lastLesson = raw.lastLesson;
    if (typeof raw.profile?.name === 'string') shelf.profile.name = raw.profile.name.slice(0, 40);
    shelf.profile.stage = stages.find((stage) => stage.id === raw.profile?.stage)?.id || 'all';
    if (Array.isArray(raw.notes))
      for (const note of raw.notes) {
        if (
          note &&
          typeof note.id === 'string' &&
          typeof note.title === 'string' &&
          typeof note.body === 'string' &&
          Number.isFinite(note.updated)
        )
          shelf.notes.push({
            id: note.id,
            title: note.title.slice(0, 90),
            body: note.body.slice(0, 10000),
            updated: note.updated,
            lessonId: ids.has(note.lessonId) ? note.lessonId : '',
          });
      }
  } catch {
    /* A damaged record or private browsing never blocks the lessons. */
  }
  return shelf;
}
export function useReading(scope = '', defaultName = '') {
  const storageKey = scope ? `${baseKey}:${scope}` : baseKey;
  const [shelf, setShelf] = useState<Shelf>(() => load(storageKey, defaultName));
  const [persistent, setPersistent] = useState(true);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(shelf));
      setPersistent(true);
    } catch {
      setPersistent(false);
    }
  }, [shelf, storageKey]);
  const toggleSaved = (id: string) =>
    setShelf((prev) => ({
      ...prev,
      saved: prev.saved.includes(id)
        ? prev.saved.filter((value) => value !== id)
        : [...prev.saved, id],
    }));
  const setProgress = useCallback(
    (id: string, page: number, done = false) =>
      setShelf((prev) => {
        const nextDone = done || prev.progress[id]?.done === true;
        if (
          prev.lastLesson === id &&
          prev.progress[id]?.page === page &&
          prev.progress[id]?.done === nextDone
        )
          return prev;
        return {
          ...prev,
          lastLesson: id,
          progress: { ...prev.progress, [id]: { page, done: nextDone } },
        };
      }),
    [],
  );
  const resume = (id: string) =>
    lessonHref(id, shelf.progress[id]?.done ? 0 : shelf.progress[id]?.page || 0);
  const saveNote = (entry: Omit<StudyNote, 'id' | 'updated'>, id?: string) =>
    setShelf((prev) => {
      const now = Date.now();
      const note = { ...entry, id: id || crypto.randomUUID(), updated: now };
      return { ...prev, notes: [note, ...prev.notes.filter((item) => item.id !== note.id)] };
    });
  const deleteNote = (id: string) =>
    setShelf((prev) => ({ ...prev, notes: prev.notes.filter((note) => note.id !== id) }));
  const saveProfile = (name: string, stage: StageFilter) =>
    setShelf((prev) => ({ ...prev, profile: { name: name.trim().slice(0, 40), stage } }));
  return { shelf, persistent, toggleSaved, setProgress, resume, saveNote, deleteNote, saveProfile };
}
export type ReadingState = ReturnType<typeof useReading>;
