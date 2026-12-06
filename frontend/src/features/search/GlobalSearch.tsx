import { Building2, HandCoins, Search, UsersRound } from "lucide-react";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router";

import type { SearchResults } from "../../api/types";
import { StagePill } from "../deals/StagePill";
import { useSearch } from "./api";
import "./search.css";

const PAUSE_MS = 150;

type Hit = { key: string; name: string; to: string; detail: ReactNode };
type Group = { label: string; icon: typeof Building2; hits: Hit[] };

/** The results grouped as Organizations, Contacts and Deals, leaving out empty groups. */
function groupsOf(results: SearchResults | undefined): Group[] {
  if (!results) return [];
  const groups: Group[] = [
    {
      label: "Organizations",
      icon: Building2,
      hits: results.organizations.map((o) => ({
        key: `o${o.id}`,
        name: o.name,
        to: `/organizations/${o.id}`,
        detail: o.industry,
      })),
    },
    {
      label: "Contacts",
      icon: UsersRound,
      hits: results.contacts.map((c) => ({
        key: `c${c.id}`,
        name: c.name,
        to: `/contacts/${c.id}`,
        detail: c.organization_name,
      })),
    },
    {
      label: "Deals",
      icon: HandCoins,
      hits: results.deals.map((d) => ({
        key: `d${d.id}`,
        name: d.name,
        to: `/deals/${d.id}`,
        detail: (
          <>
            {d.organization_name}
            <StagePill stage={d.stage} />
          </>
        ),
      })),
    },
  ];
  return groups.filter((group) => group.hits.length > 0);
}

/** The name with the part that matches the query in semibold. */
function Highlighted({ name, query }: { name: string; query: string }) {
  const at = name.toLowerCase().indexOf(query.toLowerCase());
  if (!query || at < 0) return <>{name}</>;
  return (
    <>
      {name.slice(0, at)}
      <strong>{name.slice(at, at + query.length)}</strong>
      {name.slice(at + query.length)}
    </>
  );
}

/** The text once typing has paused, so the API isn't asked on every key. */
function usePaused(text: string): string {
  const [paused, setPaused] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setPaused(text), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return paused;
}

/** Ctrl+K (Cmd+K on a Mac) focuses the field from any page and selects its text (R-SRCH-7). */
function useShortcut(input: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [input]);
}

/** Find any organization, contact or deal by name, from the top bar (R-SRCH-1 to R-SRCH-8). */
export function GlobalSearch() {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const listId = `${id}-results`;
  const paused = usePaused(text);
  const { data } = useSearch(paused);
  const groups = useMemo(() => groupsOf(data), [data]);
  const hits = groups.flatMap((group) => group.hits);
  const shortcut = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K";
  const showing = open && text.trim().length > 0 && data !== undefined;
  const optionId = (index: number) => `${id}-option-${index}`;
  useShortcut(input);

  function go(hit: Hit | undefined) {
    if (!hit) return;
    navigate(hit.to);
    setText("");
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(e: ReactKeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && hits.length > 0) {
      e.preventDefault();
      setOpen(true);
      // Wraps at both ends; from nothing highlighted, Up goes to the last result.
      setActive((i) =>
        i < 0 && step < 0 ? hits.length - 1 : (i + step + hits.length) % hits.length,
      );
    } else if (e.key === "Enter" && showing) {
      e.preventDefault();
      go(hits[active] ?? hits[0]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  let index = -1;
  return (
    <div className="search global-search">
      <Search size={15} aria-hidden />
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-expanded={showing}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showing && active >= 0 ? optionId(active) : undefined}
        aria-label="Search everything"
        aria-keyshortcuts="Control+K Meta+K"
        placeholder="Search"
        autoComplete="off"
        value={text}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setText(e.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      <kbd className="shortcut" aria-hidden>
        {shortcut}
      </kbd>
      {showing ? (
        <div
          className="panel search-dropdown"
          id={listId}
          role="listbox"
          aria-label="Search results"
        >
          {hits.length === 0 ? (
            <div className="search-none">No matches for “{text.trim()}”.</div>
          ) : (
            groups.map((group) => (
              <div key={group.label} role="group" aria-labelledby={`${id}-${group.label}`}>
                <div className="search-group" id={`${id}-${group.label}`} role="presentation">
                  {group.label}
                </div>
                {group.hits.map((hit) => {
                  index += 1;
                  const mine = index;
                  return (
                    <div
                      key={hit.key}
                      id={optionId(mine)}
                      role="option"
                      aria-selected={mine === active}
                      className="search-hit"
                      tabIndex={-1}
                      // Act on mouse down, so the field keeps its focus until the page changes.
                      onMouseDown={(e) => {
                        e.preventDefault();
                        go(hit);
                      }}
                      onMouseEnter={() => setActive(mine)}
                    >
                      <group.icon size={15} strokeWidth={1.75} aria-hidden />
                      <span className="search-name">
                        <Highlighted name={hit.name} query={paused.trim()} />
                      </span>
                      <span className="search-detail">{hit.detail}</span>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
