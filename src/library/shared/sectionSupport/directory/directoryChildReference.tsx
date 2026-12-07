import * as React from "react";
import {
  isDirectoryGrid,
  sortAlphabetically,
} from "@yext/visual-editor/section-library-support";

export type DirectoryChildReference = {
  childIndex: number;
  childId?: string;
};

type DirectoryChild = {
  id?: string;
  name?: string;
  [key: string]: any;
};

const DirectoryChildrenContext = React.createContext<DirectoryChild[]>([]);

export const DirectoryChildrenProvider = ({
  children,
  directoryChildren,
}: {
  children: React.ReactNode;
  directoryChildren: DirectoryChild[];
}) => (
  <DirectoryChildrenContext.Provider value={directoryChildren}>
    {children}
  </DirectoryChildrenContext.Provider>
);

export const useDirectoryChildren = (): DirectoryChild[] =>
  React.useContext(DirectoryChildrenContext);

/** The event start ("YYYY-MM-DDTHH:mm") from the built-in `time` field. */
const getEventStart = (child: DirectoryChild): string | undefined => {
  const start = child?.time?.start;
  return typeof start === "string" && start.length >= 10 ? start : undefined;
};

/** Today's date as "YYYY-MM-DD" in the runtime's local time zone. */
const getTodayDateString = (now: Date): string =>
  [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

/**
 * Sorts children by event start date so the events closest to today come
 * first: upcoming events (starting today or later) in ascending order, then
 * past events with the most recent first, then children without a start date
 * alphabetically. Children with the same start keep alphabetical order.
 */
export const sortByEventDate = (
  directoryChildren: DirectoryChild[],
  now: Date = new Date()
): DirectoryChild[] => {
  const today = getTodayDateString(now);
  const rank = (start: string | undefined) =>
    start === undefined ? 2 : start.slice(0, 10) >= today ? 0 : 1;

  return sortAlphabetically([...directoryChildren], "name").sort((a, b) => {
    const startA = getEventStart(a);
    const startB = getEventStart(b);
    const rankDifference = rank(startA) - rank(startB);
    if (rankDifference !== 0 || startA === undefined || startB === undefined) {
      return rankDifference;
    }
    if (startA === startB) {
      return 0;
    }
    const ascending = startA < startB ? -1 : 1;
    return rank(startA) === 0 ? ascending : -ascending;
  });
};

/**
 * Returns the directory grid children in display order. When the children
 * carry an event start date (`time.start`), they are sorted by date; otherwise
 * they are sorted alphabetically by name.
 */
export const getSortedDirectoryChildren = (
  directoryChildren: unknown
): DirectoryChild[] => {
  if (
    !Array.isArray(directoryChildren) ||
    !isDirectoryGrid(directoryChildren)
  ) {
    return [];
  }

  if (directoryChildren.some((child) => getEventStart(child) !== undefined)) {
    return sortByEventDate(directoryChildren);
  }

  return sortAlphabetically([...directoryChildren], "name");
};

export const createDirectoryChildReference = (
  child: DirectoryChild | undefined,
  childIndex: number
): DirectoryChildReference => ({
  childIndex,
  ...(typeof child?.id === "string" ? { childId: child.id } : {}),
});

export const matchesDirectoryChildReference = (
  childReference: DirectoryChildReference | undefined,
  child: DirectoryChild | undefined,
  childIndex: number
): boolean => {
  if (!childReference || childReference.childIndex !== childIndex) {
    return false;
  }

  if (childReference.childId && childReference.childId !== child?.id) {
    return false;
  }

  return true;
};

export const resolveDirectoryChildFromReference = (
  directoryChildren: DirectoryChild[],
  childReference: DirectoryChildReference | undefined
): DirectoryChild | undefined => {
  if (!childReference) {
    return undefined;
  }

  const childAtIndex = directoryChildren[childReference.childIndex];
  if (
    matchesDirectoryChildReference(
      childReference,
      childAtIndex,
      childReference.childIndex
    )
  ) {
    return childAtIndex;
  }

  if (childReference.childId) {
    return directoryChildren.find(
      (child) => child?.id === childReference.childId
    );
  }

  return childAtIndex;
};
