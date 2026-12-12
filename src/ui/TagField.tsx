import { useRef, type KeyboardEvent } from 'react';
import { normalizeTags } from '../domain/tags';
import { Icon } from './Icons';

/**
 * Tags in a field (0.12.0): the chosen ones as small labels, then room to type
 * the next. Enter or a comma takes what is typed; the suggestions beneath are
 * tags used before, on a line of their own (the row around them wraps).
 * Whatever is still typed counts as a tag when the entry is saved (the page
 * adds `text` to the tags). Leaving the field changes nothing on purpose: a
 * label or a row of suggestions appearing then would push the save button
 * away from under the finger, and the first tap would miss it (0.15.4).
 */
export function TagField({
  id,
  label,
  placeholder,
  tags,
  text,
  suggestions,
  onTags,
  onText,
}: {
  id: string;
  label: string;
  placeholder: string;
  tags: string[];
  text: string;
  suggestions: string[];
  onTags: (tags: string[]) => void;
  onText: (text: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const take = (more: string[]) => {
    onTags(normalizeTags([...tags, ...more]));
    onText('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && text.trim()) {
      e.preventDefault();
      take([text]);
    } else if (e.key === 'Backspace' && !text && tags.length) {
      onTags(tags.slice(0, -1));
    }
  };
  return (
    <>
      <div className={`tag-field input${tags.length ? ' has-tags' : ''}`} onClick={() => input.current?.focus()}>
        {tags.map((t) => (
          <span key={t} className="tag">
            {t}
            <button
              type="button"
              aria-label={`${t} entfernen`}
              onClick={(e) => {
                e.stopPropagation();
                onTags(tags.filter((x) => x !== t));
              }}
            >
              <Icon name="close" plain />
            </button>
          </span>
        ))}
        <input
          ref={input}
          id={id}
          aria-label={label}
          placeholder={tags.length ? '' : placeholder}
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            // A comma typed or pasted closes a tag.
            if (v.includes(',')) {
              const parts = v.split(',');
              take(parts.slice(0, -1));
              onText(parts.at(-1)!.trimStart());
            } else onText(v);
          }}
          onKeyDown={onKey}
          autoComplete="off"
          autoCapitalize="sentences"
          enterKeyHint="done"
        />
      </div>
      {suggestions.length > 0 && (
        <div className="tag-suggest" role="group" aria-label="Schon verwendet">
          {suggestions.map((t) => (
            <button
              key={t}
              type="button"
              className="tag-chip"
              // Keeps the focus in the field, so the blur does not take the half-typed text first.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => take([t])}
            >
              {t}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
