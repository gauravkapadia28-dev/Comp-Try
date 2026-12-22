import { ChevronRight, Search } from 'lucide-react';
import type { SearchReturnState } from '../types/companion';
import {
  getAllCustomFieldNames,
  getAllProfileTags,
  searchProfile,
  type ProfileSearchResult,
  type SearchableProfileSnapshot,
} from '../utils/profileLogic';
import { TOPIC_DEFINITIONS } from '../constants/topics';
import { BottomSheet } from './BottomSheet';

interface SearchProfileSheetProps {
  open: boolean;
  snapshot: SearchableProfileSnapshot;
  filters: SearchReturnState;
  onChangeFilters: (next: SearchReturnState) => void;
  onClose: () => void;
  onOpenResult: (result: ProfileSearchResult) => void;
  onSeePassage: (result: ProfileSearchResult) => void;
}

export function SearchProfileSheet({
  open,
  snapshot,
  filters,
  onChangeFilters,
  onClose,
  onOpenResult,
  onSeePassage,
}: SearchProfileSheetProps) {
  const results = searchProfile(snapshot, {
    query: filters.query,
    topicFilter: filters.topicFilter,
    tagFilter: filters.tagFilter,
    personFilter: filters.personFilter,
  });

  const customFields = getAllCustomFieldNames(snapshot.customDetails);
  const allTags = getAllProfileTags(snapshot.customDetails, snapshot.behaviourTags);
  const hasFilters = Boolean(
    filters.topicFilter || filters.tagFilter || filters.personFilter
  );
  const hasQueryOrFilters = Boolean(filters.query.trim() || hasFilters);

  return (
    <BottomSheet open={open} title="Search profile" onClose={onClose}>
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ink-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search saved profile"
            value={filters.query}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                query: e.target.value,
                selectedEntryId: null,
              })
            }
            placeholder="Search offline across Bio and topics"
            className="min-h-[48px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] pl-10 pr-3.5 text-[0.9375rem] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:border-[var(--color-accent)] focus:outline-none"
          />
        </div>

        {/* Compact offline filter controls */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <select
            aria-label="Filter by topic"
            value={filters.topicFilter}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                topicFilter: e.target.value,
                selectedEntryId: null,
              })
            }
            className="min-h-[44px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-xs font-medium text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
          >
            <option value="">All topics</option>
            <option value="character">Bio</option>
            <option value="unfiled">Unfiled</option>
            {customFields.map((name) => (
              <option key={name} value={`field:${name.toLowerCase()}`}>
                {name}
              </option>
            ))}
            {Object.values(TOPIC_DEFINITIONS).map((def) => (
              <option key={def.id} value={def.id}>
                {def.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by tag"
            value={filters.tagFilter}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                tagFilter: e.target.value,
                selectedEntryId: null,
              })
            }
            className="min-h-[44px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-xs font-medium text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
          >
            <option value="">All tags</option>
            {allTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by person"
            value={filters.personFilter}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                personFilter: e.target.value,
                selectedEntryId: null,
              })
            }
            className="min-h-[44px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-xs font-medium text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
          >
            <option value="">All people</option>
            {snapshot.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name.trim() || 'Unnamed person'}
              </option>
            ))}
          </select>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--color-ink-muted)]">
              {results.length} {results.length === 1 ? 'result' : 'results'}
            </span>
            <button
              type="button"
              onClick={() =>
                onChangeFilters({
                  ...filters,
                  topicFilter: '',
                  tagFilter: '',
                  personFilter: '',
                  selectedEntryId: null,
                })
              }
              className="inline-flex min-h-[40px] items-center px-1 text-xs font-medium text-[var(--color-accent)] underline underline-offset-4"
            >
              Clear filters
            </button>
          </div>
        )}

        {!hasQueryOrFilters ? (
          <p className="py-4 text-center text-sm text-[var(--color-ink-muted)]">
            Searches locally on this phone, including Unfiled entries and your Bio.
          </p>
        ) : results.length === 0 ? (
          <p className="py-4 text-center text-sm text-[var(--color-ink-muted)]">
            Nothing matches that search yet.
          </p>
        ) : (
          <div className="divide-y divide-[var(--color-hairline)] border-y border-[var(--color-hairline)]">
            {results.map((res) => {
              const isSelected =
                Boolean(filters.selectedEntryId) &&
                filters.selectedEntryId === (res.entryId ?? res.id);
              const metaParts = [res.topicLabel];
              if (res.linkedPersonNames.length > 0) {
                metaParts.push(res.linkedPersonNames.join(', '));
              }
              if (res.tags.length > 0) {
                metaParts.push(res.tags.join(', '));
              }
              if (res.alsoInBio) {
                metaParts.push('Also in Bio');
              }

              return (
                <div
                  key={res.id}
                  className={`py-3 ${
                    isSelected
                      ? '-mx-2 rounded-xl bg-[var(--color-accent-soft)]/55 px-2'
                      : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenResult(res)}
                    className="flex min-h-[48px] w-full items-start justify-between gap-3 text-left"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-[0.9375rem] font-medium leading-snug text-[var(--color-ink)]">
                        {res.title}
                      </p>
                      <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
                        {res.snippet}
                      </p>
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        {metaParts.join(' · ')}
                      </p>
                    </div>
                    <ChevronRight
                      className="mt-1 h-4 w-4 shrink-0 text-[var(--color-ink-muted)]"
                      aria-hidden="true"
                    />
                  </button>

                  {(res.sourceQuote || res.kind === 'bio') && (
                    <button
                      type="button"
                      onClick={() => onSeePassage(res)}
                      className="mt-0.5 inline-flex min-h-[40px] items-center text-xs font-medium text-[var(--color-accent)] underline underline-offset-4"
                    >
                      See passage
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
