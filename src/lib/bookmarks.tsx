import * as React from "react";

const STORAGE_KEY = "klepu_bookmarks_v1";

interface BookmarksContextValue {
  slugs: string[];
  count: number;
  isBookmarked: (slug: string) => boolean;
  toggleBookmark: (slug: string) => boolean;
  removeBookmark: (slug: string) => void;
  clearBookmarks: () => void;
}

const BookmarksContext = React.createContext<BookmarksContextValue>({
  slugs: [],
  count: 0,
  isBookmarked: () => false,
  toggleBookmark: () => false,
  removeBookmark: () => {},
  clearBookmarks: () => {},
});

export function BookmarksProvider({ children }: { children: React.ReactNode }) {
  // Start empty on SSR so server/client hydration always matches; hydrate from localStorage after mount.
  const [slugs, setSlugs] = React.useState<string[]>([]);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSlugs(parsed.filter((item): item is string => typeof item === "string"));
        }
      }
    } catch {
      // Ignore storage read failures in private mode.
    } finally {
      setHydrated(true);
    }
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slugs));
    } catch {
      // Ignore quota / private browsing write errors.
    }
  }, [slugs, hydrated]);

  const isBookmarked = React.useCallback((slug: string) => slugs.includes(slug), [slugs]);

  const toggleBookmark = React.useCallback(
    (slug: string) => {
      const currentlySaved = slugs.includes(slug);
      setSlugs((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]));
      return !currentlySaved;
    },
    [slugs],
  );

  const removeBookmark = React.useCallback((slug: string) => {
    setSlugs((prev) => prev.filter((s) => s !== slug));
  }, []);

  const clearBookmarks = React.useCallback(() => {
    setSlugs([]);
  }, []);

  const value = React.useMemo(
    () => ({
      slugs,
      count: slugs.length,
      isBookmarked,
      toggleBookmark,
      removeBookmark,
      clearBookmarks,
    }),
    [slugs, isBookmarked, toggleBookmark, removeBookmark, clearBookmarks],
  );

  return <BookmarksContext.Provider value={value}>{children}</BookmarksContext.Provider>;
}

export function useBookmarks() {
  return React.useContext(BookmarksContext);
}

